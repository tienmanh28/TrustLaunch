import {projectCreationOutcome} from './actionOutcome';
import {boundedMap} from './readBatch';
import {sessionWalletTransport, watchProviderChanges} from './walletProvider';
import {productionRpcTransport} from './rpcTransport';
import {createPublicClient, createWalletClient, custom, decodeEventLog, keccak256, toBytes, type Address, type EIP1193Provider, type Hash, type Hex} from 'viem';
import {milestoneEscrowAbi} from './abi';
import {ANVIL_CHAIN_ID, chainForId, type RegistryConfig} from './config';
import {projectRegistryAbi} from './registry';
import {releaseInfo, SUPERSEDED_CREATE_TEXT} from './releases';
import {fetchVerifiedProjectMetadata, projectIdFor, type ProjectMetadata, type RegistryCreateInput} from './registry';
import {simulateBeforeSubmission, runTransaction, readableError, TransactionFlowError, isMinedReceiptForSubmission} from './transactions';
import type {TransactionUpdate} from './types';

export interface RegistryProject {
  projectId: Hex;
  creator: Address;
  escrow: Address;
  slugHash: Hex;
  metadataHash: Hex;
  metadataURI: string;
  snapshotBlock: bigint;
}

export interface RegistryProjectPage {
  projectIds: Hex[];
  total: bigint;
  snapshotBlock: bigint;
}

export class RegistryGateway {
  readonly publicClient;

  constructor(readonly config: RegistryConfig) {
    this.publicClient = createPublicClient({chain: chainForId(config.chainId), cacheTime: 0, batch: {multicall: true}, transport: productionRpcTransport(config)});
  }

  private registryVerification?: {block: bigint; promise: Promise<Address>};
  private verifyRegistry(block: bigint): Promise<Address> {
    if (this.registryVerification?.block === block) return this.registryVerification.promise;
    const promise = (async () => {
      const [code, token] = await Promise.all([
        this.publicClient.getCode({address: this.config.registryAddress, blockNumber: block}),
        this.publicClient.readContract({address: this.config.registryAddress, abi: projectRegistryAbi, functionName: 'fundingToken', blockNumber: block}),
      ]);
      if (!code || code === '0x') throw new Error('Không tìm thấy Registry trên mạng đã chọn.');
      if (token.toLowerCase() !== this.config.mockUSDCAddress.toLowerCase()) throw new Error('Funding token của Registry không khớp cấu hình.');
      return token;
    })();
    this.registryVerification = {block, promise};
    void promise.catch(() => { if (this.registryVerification?.promise === promise) this.registryVerification = undefined; });
    return promise;
  }

  private async assertRpcChain(): Promise<void> {
    const actual = await this.publicClient.getChainId();
    if (actual !== this.config.chainId) throw new Error(`RPC trả chain ${actual}, cấu hình yêu cầu ${this.config.chainId}.`);
  }

  async createProject(account: Address, input: RegistryCreateInput, onUpdate: (update: TransactionUpdate) => void, provider?: EIP1193Provider, sessionValid: () => boolean = () => true): Promise<{project: RegistryProject; hash: Hash}> {
    if (this.config.readOnly) throw new Error('LEGACY REGISTRY is read-only.');
    if (releaseInfo(this.config).superseded) throw new Error(SUPERSEDED_CREATE_TEXT);
    const selectedProvider = provider ?? window.ethereum;
    if (!selectedProvider) throw new Error('Không tìm thấy ví EIP-1193.');
    let invalidated = false;
    const unwatch = watchProviderChanges(selectedProvider, () => {invalidated = true;});
    const verifySession = () => {if (invalidated || !sessionValid()) throw new Error('Ví đã đổi phiên; kiểm tra và xác nhận lại dự án trước khi ký.');};
    try {
      await this.assertRpcChain();
      verifySession();
      const wallet = createWalletClient({chain: chainForId(this.config.chainId), transport: sessionWalletTransport(selectedProvider, () => !invalidated && sessionValid())});
      const expectedId = projectIdFor(account, input.slug);
      const receipt = await runTransaction({
        expectedChainId: this.config.chainId,
        getChainId: () => wallet.getChainId(),
        outcome: projectCreationOutcome(this.config.registryAddress, expectedId, account),
        prepareSignature: async () => {
          verifySession();
          const [authorized] = await wallet.getAddresses();
          if (!authorized || authorized.toLowerCase() !== account.toLowerCase()) {
            throw new Error('Ví đã đổi account; hãy kiểm tra và xác nhận lại điều khoản.');
          }
          const snapshotBlock = await this.publicClient.getBlockNumber();
          const [code, token] = await Promise.all([
            this.publicClient.getCode({address: this.config.registryAddress, blockNumber: snapshotBlock}),
            this.publicClient.readContract({address: this.config.registryAddress, abi: projectRegistryAbi, functionName: 'fundingToken', blockNumber: snapshotBlock}),
          ]);
          if (!code || code === '0x' || token.toLowerCase() !== this.config.mockUSDCAddress.toLowerCase()) {
            throw new Error('Registry hoặc funding token không khớp cấu hình.');
          }
          const simulation = await simulateBeforeSubmission(() => this.publicClient.simulateContract({
            account,
            address: this.config.registryAddress,
            abi: projectRegistryAbi,
            functionName: 'createProject',
            args: [input],
          }));
          const [beforeWrite] = await wallet.getAddresses();
          if (!beforeWrite || beforeWrite.toLowerCase() !== account.toLowerCase()) {
            throw new Error('Ví đã đổi account trước khi gửi giao dịch.');
          }
          const chainBeforeWrite = await wallet.getChainId();
          if (chainBeforeWrite !== this.config.chainId) {
            throw new Error(`Provider đã đổi sang chain ${chainBeforeWrite} trước khi gửi giao dịch; yêu cầu ${this.config.chainId}. Chưa gửi giao dịch.`);
          }
          verifySession();
          return () => wallet.writeContract(simulation.request);
        },
        waitForReceipt: async hash => {
          const receipt = await this.publicClient.waitForTransactionReceipt({hash});
          if (!isMinedReceiptForSubmission(receipt, hash))
            throw new Error('Receipt chưa có block xác minh được.');
          const block = await this.publicClient.getBlock({blockNumber: receipt.blockNumber});
          if (!block.hash || block.hash.toLowerCase() !== receipt.blockHash.toLowerCase())
            throw new Error('Receipt chưa nằm trên chain canonical.');
          return receipt;
        },
        onUpdate,
      });
      try {
        const created = receipt.logs.flatMap(log => {
          if (log.address.toLowerCase() !== this.config.registryAddress.toLowerCase()) return [];
          try {
            const event = decodeEventLog({abi: projectRegistryAbi, data: log.data, topics: log.topics});
            return event.eventName === 'ProjectCreated' ? [event.args] : [];
          } catch { return []; }
        });
        if (created.length !== 1 || created[0].projectId.toLowerCase() !== expectedId.toLowerCase()
          || created[0].creator.toLowerCase() !== account.toLowerCase()) {
          throw new Error('Receipt không có ProjectCreated khớp creator và project ID.');
        }
        const project = await this.readProject(expectedId);
        if (project.escrow.toLowerCase() !== created[0].escrow.toLowerCase()
          || project.metadataHash.toLowerCase() !== input.metadataHash.toLowerCase()
          || project.metadataURI !== input.metadataURI) {
          throw new Error('Dữ liệu Registry sau giao dịch không khớp receipt hoặc metadata.');
        }
        const readEscrow = (functionName: 'reviewer' | 'fundingGoal' | 'fundingDeadline' | 'milestoneCount') =>
          this.publicClient.readContract({
            address: project.escrow, abi: milestoneEscrowAbi, functionName, blockNumber: project.snapshotBlock,
          });
        const [reviewer, fundingGoal, fundingDeadline, milestoneCount] = await Promise.all([
          readEscrow('reviewer'), readEscrow('fundingGoal'), readEscrow('fundingDeadline'), readEscrow('milestoneCount'),
        ]);
        if ((reviewer as Address).toLowerCase() !== input.reviewer.toLowerCase() || fundingGoal !== input.fundingGoal
          || fundingDeadline !== input.fundingDeadline || milestoneCount !== BigInt(input.milestones.length)) {
          throw new Error('Điều khoản escrow sau giao dịch không khớp dữ liệu đã ký.');
        }
        const milestones = await Promise.all(input.milestones.map((_, index) => this.publicClient.readContract({
          address: project.escrow,
          abi: milestoneEscrowAbi,
          functionName: 'getMilestone',
          args: [BigInt(index)],
          blockNumber: project.snapshotBlock,
        })));
        if (milestones.some((milestone, index) => milestone.allocation !== input.milestones[index].allocation
          || milestone.submissionDeadline !== input.milestones[index].submissionDeadline
          || milestone.criteriaHash.toLowerCase() !== input.milestones[index].criteriaHash.toLowerCase())) {
          throw new Error('Milestone escrow sau giao dịch không khớp dữ liệu đã ký.');
        }
        return {project, hash: receipt.transactionHash};
      } catch (error) {
        onUpdate({phase: 'confirmation_unknown', hash: receipt.transactionHash,
          message: `Giao dịch đã thành công nhưng chưa đọc lại được dự án: ${readableError(error)} Không gửi lại; mở explorer để kiểm tra rồi đọc lại trang.`});
        throw new TransactionFlowError('confirmation_unknown', error, receipt.transactionHash);
      }
    } finally {unwatch();}
  }

  async projectCount(): Promise<{total: bigint; snapshotBlock: bigint}> {
    await this.assertRpcChain();
    const snapshotBlock = await this.publicClient.getBlockNumber();
    const total = await this.publicClient.readContract({
      address: this.config.registryAddress, abi: projectRegistryAbi, functionName: 'projectCount', blockNumber: snapshotBlock,
    });
    return {total, snapshotBlock};
  }

  async listProjectIds(start = 0n, limit = 20n, atBlock?: bigint): Promise<RegistryProjectPage> {
    if (start < 0n || limit < 1n || limit > 20n) throw new Error('Trang dự án không hợp lệ.');
    await this.assertRpcChain();
    const snapshotBlock = atBlock ?? await this.publicClient.getBlockNumber();
    const [, total] = await Promise.all([
      this.verifyRegistry(snapshotBlock),
      this.publicClient.readContract({address: this.config.registryAddress, abi: projectRegistryAbi, functionName: 'projectCount', blockNumber: snapshotBlock}),
    ]);
    const end = start + limit < total ? start + limit : total;
    const projectIds = await boundedMap(Array.from({length: Number(end > start ? end - start : 0n)}, (_, index) => index), 20, index =>
      this.publicClient.readContract({
        address: this.config.registryAddress,
        abi: projectRegistryAbi,
        functionName: 'projectIdAt',
        args: [start + BigInt(index)],
        blockNumber: snapshotBlock,
      }),
    );
    if (new Set(projectIds.map(id => id.toLowerCase())).size !== projectIds.length) throw new Error('Registry returned duplicate project IDs');
    return {projectIds, total, snapshotBlock};
  }

  async readProject(projectId: Hex, atBlock?: bigint): Promise<RegistryProject> {
    await this.assertRpcChain();
    const snapshotBlock = atBlock ?? await this.publicClient.getBlockNumber();
    const [fundingToken, record] = await Promise.all([
      this.verifyRegistry(snapshotBlock),
      this.publicClient.readContract({address: this.config.registryAddress, abi: projectRegistryAbi, functionName: 'getProject', args: [projectId], blockNumber: snapshotBlock}),
    ]);
    const [escrowCode, reverseId, creator, escrowToken] = await Promise.all([
      this.publicClient.getCode({address: record.escrow, blockNumber: snapshotBlock}),
      this.publicClient.readContract({address: this.config.registryAddress, abi: projectRegistryAbi, functionName: 'projectIdByEscrow', args: [record.escrow], blockNumber: snapshotBlock}),
      this.publicClient.readContract({address: record.escrow, abi: milestoneEscrowAbi, functionName: 'creator', blockNumber: snapshotBlock}),
      this.publicClient.readContract({address: record.escrow, abi: milestoneEscrowAbi, functionName: 'fundingToken', blockNumber: snapshotBlock}),
    ]);
    if (!escrowCode || escrowCode === '0x' || reverseId.toLowerCase() !== projectId.toLowerCase()
      || creator.toLowerCase() !== record.creator.toLowerCase()
      || escrowToken.toLowerCase() !== fundingToken.toLowerCase()) {
      throw new Error('Dữ liệu dự án không khớp giữa Registry và escrow.');
    }
    return {...record, projectId, snapshotBlock};
  }

  async readVerifiedMetadata(project: RegistryProject): Promise<ProjectMetadata> {
    const {metadata} = await fetchVerifiedProjectMetadata(project.metadataURI, project.metadataHash, this.config.chainId === ANVIL_CHAIN_ID);
    const count = await this.publicClient.readContract({
      address: project.escrow, abi: milestoneEscrowAbi, functionName: 'milestoneCount', blockNumber: project.snapshotBlock,
    });
    if (count !== BigInt(metadata.milestones.length)) throw new Error('Số milestone trong metadata không khớp escrow.');
    const milestones = await Promise.all(metadata.milestones.map((_, index) => this.publicClient.readContract({
      address: project.escrow, abi: milestoneEscrowAbi, functionName: 'getMilestone', args: [BigInt(index)], blockNumber: project.snapshotBlock,
    })));
    if (milestones.some((milestone, index) => milestone.criteriaHash.toLowerCase()
      !== keccak256(toBytes(metadata.milestones[index].criteria)).toLowerCase())) {
      throw new Error('Tiêu chí milestone trong metadata không khớp escrow.');
    }
    return metadata;
  }
}
