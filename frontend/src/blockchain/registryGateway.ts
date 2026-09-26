import {createPublicClient, createWalletClient, custom, decodeEventLog, http, keccak256, toBytes, type Address, type EIP1193Provider, type Hash, type Hex} from 'viem';
import {milestoneEscrowAbi} from './abi';
import {ANVIL_CHAIN_ID, chainForId, type RegistryConfig} from './config';
import {projectRegistryAbi} from './registry';
import {fetchVerifiedProjectMetadata, projectIdFor, type ProjectMetadata, type RegistryCreateInput} from './registry';
import {runTransaction} from './transactions';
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
    this.publicClient = createPublicClient({chain: chainForId(config.chainId), transport: http(config.rpcUrl)});
  }

  private async assertRpcChain(): Promise<void> {
    const actual = await this.publicClient.getChainId();
    if (actual !== this.config.chainId) throw new Error(`RPC trả chain ${actual}, cấu hình yêu cầu ${this.config.chainId}.`);
  }

  async createProject(account: Address, input: RegistryCreateInput, onUpdate: (update: TransactionUpdate) => void, provider?: EIP1193Provider): Promise<{project: RegistryProject; hash: Hash}> {
    await this.assertRpcChain();
    const selectedProvider = provider ?? window.ethereum;
    if (!selectedProvider) throw new Error('Không tìm thấy ví EIP-1193.');
    const wallet = createWalletClient({chain: chainForId(this.config.chainId), transport: custom(selectedProvider)});
    const expectedId = projectIdFor(account, input.slug);
    const receipt = await runTransaction({
      expectedChainId: this.config.chainId,
      getChainId: () => wallet.getChainId(),
      requestSignature: async () => {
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
        const simulation = await this.publicClient.simulateContract({
          account,
          address: this.config.registryAddress,
          abi: projectRegistryAbi,
          functionName: 'createProject',
          args: [input],
        });
        const [beforeWrite] = await wallet.getAddresses();
        if (!beforeWrite || beforeWrite.toLowerCase() !== account.toLowerCase()) {
          throw new Error('Ví đã đổi account trước khi gửi giao dịch.');
        }
        return wallet.writeContract(simulation.request);
      },
      waitForReceipt: hash => this.publicClient.waitForTransactionReceipt({hash}),
      onUpdate,
    });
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
  }

  async projectCount(): Promise<{total: bigint; snapshotBlock: bigint}> {
    await this.assertRpcChain();
    const snapshotBlock = await this.publicClient.getBlockNumber();
    const total = await this.publicClient.readContract({
      address: this.config.registryAddress, abi: projectRegistryAbi, functionName: 'projectCount', blockNumber: snapshotBlock,
    });
    return {total, snapshotBlock};
  }

  async listProjectIds(start = 0n, limit = 20n): Promise<RegistryProjectPage> {
    if (start < 0n || limit < 1n || limit > 20n) throw new Error('Trang dự án không hợp lệ.');
    await this.assertRpcChain();
    const snapshotBlock = await this.publicClient.getBlockNumber();
    const [code, token, total] = await Promise.all([
      this.publicClient.getCode({address: this.config.registryAddress, blockNumber: snapshotBlock}),
      this.publicClient.readContract({address: this.config.registryAddress, abi: projectRegistryAbi, functionName: 'fundingToken', blockNumber: snapshotBlock}),
      this.publicClient.readContract({address: this.config.registryAddress, abi: projectRegistryAbi, functionName: 'projectCount', blockNumber: snapshotBlock}),
    ]);
    if (!code || code === '0x') throw new Error('Không tìm thấy Registry trên mạng đã chọn.');
    if (token.toLowerCase() !== this.config.mockUSDCAddress.toLowerCase()) {
      throw new Error('Funding token của Registry không khớp cấu hình.');
    }
    const end = start + limit < total ? start + limit : total;
    const projectIds = await Promise.all(Array.from({length: Number(end > start ? end - start : 0n)}, (_, index) =>
      this.publicClient.readContract({
        address: this.config.registryAddress,
        abi: projectRegistryAbi,
        functionName: 'projectIdAt',
        args: [start + BigInt(index)],
        blockNumber: snapshotBlock,
      }),
    ));
    return {projectIds, total, snapshotBlock};
  }

  async readProject(projectId: Hex): Promise<RegistryProject> {
    await this.assertRpcChain();
    const snapshotBlock = await this.publicClient.getBlockNumber();
    const [registryCode, fundingToken, record] = await Promise.all([
      this.publicClient.getCode({address: this.config.registryAddress, blockNumber: snapshotBlock}),
      this.publicClient.readContract({address: this.config.registryAddress, abi: projectRegistryAbi, functionName: 'fundingToken', blockNumber: snapshotBlock}),
      this.publicClient.readContract({address: this.config.registryAddress, abi: projectRegistryAbi, functionName: 'getProject', args: [projectId], blockNumber: snapshotBlock}),
    ]);
    if (!registryCode || registryCode === '0x') throw new Error('Không tìm thấy Registry trên mạng đã chọn.');
    if (fundingToken.toLowerCase() !== this.config.mockUSDCAddress.toLowerCase()) {
      throw new Error('Funding token của Registry không khớp cấu hình.');
    }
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
