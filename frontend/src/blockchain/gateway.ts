import {escrowActionOutcome} from './actionOutcome';
import {guardActivation} from './activationGuard';
import {contributionGuardMessage, isMissingGetter, readReleaseContributionGuard} from './contributionGuard';
import {productionRpcTransport} from './rpcTransport';
import {
  createPublicClient,
  createWalletClient,
  custom,
  type Address,
  type Hash,
  type Hex,
  decodeEventLog,
} from 'viem';
import {milestoneEscrowAbi, mockUSDCAbi} from './abi';
import {releaseInfo} from './releases';
import {chainForId, type OnchainConfig} from './config';
import {eventRange, type OnchainEventPage} from './eventHistory';
import {simulateBeforeSubmission, runTransaction, isMinedReceiptForSubmission} from './transactions';
import {inspectProvider, sessionWalletTransport, watchProviderChanges, selectWalletProvider, type SelectedWalletProvider, type WalletDiagnostic} from './walletProvider';
import {reconnectWallet, type WalletReconnectOptions} from './walletReconnect';
import type {OnchainEvent, OnchainMilestone, OnchainSnapshot, TransactionUpdate} from './types';

export type AccountSnapshot = Pick<OnchainSnapshot,
  'account' | 'accountEthBalance' | 'accountTokenBalance' | 'accountAllowance' | 'accountContribution' | 'accountRefundClaimed'>;

export function emptyAccountSnapshot(): AccountSnapshot {
  return {account: undefined, accountEthBalance: 0n, accountTokenBalance: 0n,
    accountAllowance: 0n, accountContribution: 0n, accountRefundClaimed: false};
}

export type ContractAction =
  | {kind: 'faucet'}
  | {kind: 'approve'; amount: bigint}
  | {kind: 'contribute'; amount: bigint}
  | {kind: 'activate'}
  | {kind: 'triggerFundingRefund'}
  | {kind: 'submitEvidence'; milestoneId: bigint; evidenceHash: Hex; evidenceURI: string}
  | {kind: 'approveMilestone'; milestoneId: bigint}
  | {kind: 'rejectMilestone'; milestoneId: bigint}
  | {kind: 'processTimeout'; milestoneId: bigint}
  | {kind: 'finalize'; milestoneId: bigint}
  | {kind: 'withdraw'}
  | {kind: 'claimRefund'};

export class WalletUnavailableError extends Error {
  constructor() {
    super('Tab này không có ví trình duyệt. Hãy mở trang trong Chrome/Edge/Firefox có MetaMask hoặc ví tương thích được bật, rồi thử lại.');
  }
}

export class SepoliaGateway {
  readonly publicClient;
  private selectedWallet?: SelectedWalletProvider;
  private rpcCounts = {total: 0, critical: 0, history: 0};
  private criticalReadDepth = 0;
  private historyReadDepth = 0;

  rpcDiagnostics() { return {...this.rpcCounts}; }

  selectedProvider() { return this.selectedWallet?.provider; }

  constructor(readonly config: OnchainConfig) {
    const baseTransport = productionRpcTransport(config);
    const measuredTransport: typeof baseTransport = parameters => {
      const transport = baseTransport(parameters);
      return {...transport, request: async (...args) => {
        const method = args[0].method;
        this.rpcCounts.total += 1;
        if (this.historyReadDepth > 0 || method === 'eth_getLogs') this.rpcCounts.history += 1;
        else if (this.criticalReadDepth > 0) this.rpcCounts.critical += 1;
        return transport.request(...args);
      }};
    };
    this.publicClient = createPublicClient({
      chain: chainForId(config.chainId),
      cacheTime: 0,
      // viem batches same-tick readContract calls into Multicall3 at the
      // requested block, keeping one coherent snapshot with fewer HTTP trips.
      batch: {multicall: true},
      // A stalled public RPC must become a visible, retryable UI error instead of
      // leaving the page in an indefinite loading state.
      transport: measuredTransport,
    });
  }

  private async walletClient() {
    const selected = await selectWalletProvider(this.config.chainId, this.selectedWallet).catch(cause => {
      if (cause instanceof Error && /không có ví EIP-1193/.test(cause.message)) throw new WalletUnavailableError();
      throw cause;
    });
    this.selectedWallet = selected;
    return {selected, wallet: createWalletClient({chain: chainForId(this.config.chainId), transport: custom(selected.provider)})};
  }

  async connect(options?: WalletReconnectOptions): Promise<{account: Address; chainId: number; diagnostic: WalletDiagnostic}> {
    return reconnectWallet(async () => (await this.walletClient()).selected, this.config.chainId, options);
  }

  async authorizedAccount(): Promise<{account?: Address; chainId?: number; diagnostic?: WalletDiagnostic}> {
    try {
      const {selected} = await this.walletClient();
      const diagnostic = await inspectProvider(selected, this.config.chainId);
      return {account: diagnostic.account, chainId: diagnostic.detectedChainId, diagnostic};
    } catch (cause) {
      if (cause instanceof WalletUnavailableError) return {};
      throw cause;
    }
  }

  async switchToConfiguredChain(): Promise<void> {
    const {wallet} = await this.walletClient();
    await wallet.switchChain({id: this.config.chainId});
  }

  private async assertRpcChain(): Promise<void> {
    const actual = await this.publicClient.getChainId();
    if (actual !== this.config.chainId) throw new Error(`RPC trả chain ${actual}, cấu hình yêu cầu ${this.config.chainId}.`);
  }

  // Account-only reads keep the project snapshot and event history stable when
  // MetaMask changes accounts. Callers still validate the selected provider.
  async readAccount(account: Address, blockNumber: bigint): Promise<AccountSnapshot> {
    await this.assertRpcChain();
    const escrow = this.config.escrowAddress;
    const [accountEthBalance, accountTokenBalance, accountAllowance, accountContribution, accountRefundClaimed] = await Promise.all([
      this.publicClient.getBalance({address: account, blockNumber}),
      this.publicClient.readContract({address: this.config.mockUSDCAddress, abi: mockUSDCAbi,
        functionName: 'balanceOf', args: [account], blockNumber}),
      this.publicClient.readContract({address: this.config.mockUSDCAddress, abi: mockUSDCAbi,
        functionName: 'allowance', args: [account, escrow], blockNumber}),
      this.publicClient.readContract({address: escrow, abi: milestoneEscrowAbi,
        functionName: 'contributions', args: [account], blockNumber}),
      this.publicClient.readContract({address: escrow, abi: milestoneEscrowAbi,
        functionName: 'refundClaimed', args: [account], blockNumber}),
    ]);
    return {account, accountEthBalance, accountTokenBalance, accountAllowance,
      accountContribution, accountRefundClaimed};
  }

  async read(account?: Address, atBlock?: bigint): Promise<OnchainSnapshot> {
    this.criticalReadDepth += 1;
    try { return await this.readAtHead(account, atBlock); }
    finally { this.criticalReadDepth -= 1; }
  }

  private async readAtHead(account?: Address, atBlock?: bigint): Promise<OnchainSnapshot> {
    await this.assertRpcChain();
    const blockNumber = atBlock ?? await this.publicClient.getBlockNumber();
    const blockAndCode = Promise.all([
      this.publicClient.getBlock({blockNumber}),
      this.publicClient.getCode({address: this.config.mockUSDCAddress, blockNumber}),
      this.publicClient.getCode({address: this.config.escrowAddress, blockNumber}),
    ]);

    const escrow = this.config.escrowAddress;
    const readEscrow = <T>(functionName: string, args?: readonly unknown[]) =>
      this.publicClient.readContract({
        address: escrow,
        abi: milestoneEscrowAbi,
        functionName,
        args,
        blockNumber,
      } as never) as Promise<T>;

    const accountValues = account ? this.readAccountAtBlock(account, blockNumber) : Promise.resolve(emptyAccountSnapshot());
    const terms = Promise.all([
      readEscrow<Address>('creator'), readEscrow<Address>('reviewer'), readEscrow<Address>('fundingToken'),
      readEscrow<bigint>('fundingGoal'), readEscrow<bigint>('fundingDeadline'),
      readEscrow<bigint>('reviewPeriod'), readEscrow<bigint>('retryPeriod'),
      readEscrow<number>('projectState'), readEscrow<bigint>('currentMilestoneId'),
      readEscrow<bigint>('totalContributed'), readEscrow<bigint>('totalReleaseCredited'),
      readEscrow<bigint>('creatorWithdrawable'), readEscrow<bigint>('totalCreatorWithdrawn'),
      readEscrow<bigint>('remainingRefundPool'), readEscrow<bigint>('totalRefunded'),
      readEscrow<bigint>('milestoneCount'),
    ] as const);
    // Getters that older bytecode does not have. They join the same multicall, so they cost no extra request.
    const missingAsNull = (cause: unknown) => {if (isMissingGetter(cause)) return null; throw cause;};
    const addedLater = Promise.all([
      // Not needed to display the project; without it the reviewer is 'unknown' and contributing stays blocked.
      readEscrow<Address>('enrollmentRegistry').catch(missingAsNull).catch(() => undefined),
      readEscrow<bigint>('activationDeadline').catch(missingAsNull),
    ] as const);
    const [[block, tokenCode, escrowCode], [
      creator,
      reviewer,
      fundingToken,
      fundingGoal,
      fundingDeadline,
      reviewPeriod,
      retryPeriod,
      projectState,
      currentMilestoneId,
      totalContributed,
      totalReleaseCredited,
      creatorWithdrawable,
      totalCreatorWithdrawn,
      remainingRefundPool,
      totalRefunded,
      milestoneCount,
    ], accountValuesAtBlock, [enrollmentRegistry, activationDeadline]] = await Promise.all([blockAndCode, terms, accountValues, addedLater]);
    if (!tokenCode || tokenCode === '0x' || !escrowCode || escrowCode === '0x') {
      throw new Error('Không tìm thấy bytecode tại địa chỉ cấu hình trên mạng đã chọn.');
    }

    if (fundingToken.toLowerCase() !== this.config.mockUSDCAddress.toLowerCase()) {
      throw new Error('Escrow fundingToken không khớp với MockUSDC trong cấu hình.');
    }

    if (activationDeadline === null && releaseInfo(this.config).release === 'v2') throw new Error('Escrow v2 không trả về hạn kích hoạt; chưa thể tin dữ liệu này.');

    const milestones = await Promise.all(
      Array.from({length: Number(milestoneCount)}, async (_, index) => {
        const value = await readEscrow<OnchainMilestone>(
          'getMilestone',
          [BigInt(index)],
        );
        return value;
      }),
    );

    const {accountEthBalance, accountTokenBalance, accountAllowance,
      accountContribution, accountRefundClaimed} = accountValuesAtBlock;

    return {
      blockNumber,
      blockTimestamp: block.timestamp,
      creator,
      reviewer,
      enrollmentRegistry,
      fundingToken,
      fundingGoal,
      fundingDeadline,
      activationDeadline,
      reviewPeriod,
      retryPeriod,
      projectState,
      currentMilestoneId,
      totalContributed,
      totalReleaseCredited,
      creatorWithdrawable,
      totalCreatorWithdrawn,
      remainingRefundPool,
      totalRefunded,
      milestones,
      account,
      accountEthBalance,
      accountTokenBalance,
      accountAllowance,
      accountContribution,
      accountRefundClaimed,
    };
  }

  private async readAccountAtBlock(account: Address, blockNumber: bigint): Promise<AccountSnapshot> {
    const escrow = this.config.escrowAddress;
    const [accountEthBalance, accountTokenBalance, accountAllowance, accountContribution, accountRefundClaimed] = await Promise.all([
      this.publicClient.getBalance({address: account, blockNumber}),
      this.publicClient.readContract({address: this.config.mockUSDCAddress, abi: mockUSDCAbi,
        functionName: 'balanceOf', args: [account], blockNumber}),
      this.publicClient.readContract({address: this.config.mockUSDCAddress, abi: mockUSDCAbi,
        functionName: 'allowance', args: [account, escrow], blockNumber}),
      this.publicClient.readContract({address: escrow, abi: milestoneEscrowAbi,
        functionName: 'contributions', args: [account], blockNumber}),
      this.publicClient.readContract({address: escrow, abi: milestoneEscrowAbi,
        functionName: 'refundClaimed', args: [account], blockNumber}),
    ]);
    return {account, accountEthBalance, accountTokenBalance, accountAllowance, accountContribution, accountRefundClaimed};
  }

  async readEvents(snapshotBlock: bigint, toBlock = snapshotBlock): Promise<OnchainEventPage> {
    this.historyReadDepth += 1;
    try { return await this.readEventPage(snapshotBlock, toBlock); }
    finally { this.historyReadDepth -= 1; }
  }

  private async readEventPage(snapshotBlock: bigint, toBlock: bigint): Promise<OnchainEventPage> {
    await this.assertRpcChain();
    const range = eventRange(this.config.escrowDeploymentBlock, snapshotBlock, toBlock);
    const logs = await this.publicClient.getLogs({
      address: this.config.escrowAddress,
      fromBlock: range.fromBlock,
      toBlock: range.toBlock,
    });
    const events = logs.flatMap((log): OnchainEvent[] => {
      if (!log.transactionHash || log.blockNumber === null || log.logIndex === null) return [];
      try {
        const decoded = decodeEventLog({abi: milestoneEscrowAbi, data: log.data, topics: log.topics});
        return [{
          eventName: decoded.eventName,
          args: decoded.args as Record<string, unknown>,
          blockNumber: log.blockNumber,
          transactionHash: log.transactionHash,
          logIndex: log.logIndex,
        }];
      } catch {
        return [];
      }
    }).sort((a, b) => a.blockNumber === b.blockNumber
      ? b.logIndex - a.logIndex
      : a.blockNumber > b.blockNumber ? -1 : 1);

    return {...range, events};
  }

  async execute(account: Address, action: ContractAction, onUpdate: (update: TransactionUpdate) => void) {
    const selected = this.selectedWallet;
    if (!selected) throw new Error('Chưa xác minh provider. Hãy Đọc lại từ chain trước khi ký.');
    const wallet = createWalletClient({chain: chainForId(this.config.chainId), transport: sessionWalletTransport(selected.provider, () => !invalidated)});
    let invalidated = false;
    const unwatch = watchProviderChanges(selected.provider, () => {invalidated = true;});
    const verifySigner = async () => {
      if (invalidated) throw new Error('Ví đã đổi phiên; chuẩn bị lại thao tác.');
      const diagnostic = await inspectProvider(selected, this.config.chainId);
      if (invalidated) throw new Error('Ví đã đổi phiên; chuẩn bị lại thao tác.');
      if (diagnostic.detectedChainId !== this.config.chainId || diagnostic.account?.toLowerCase() !== account.toLowerCase()) {
        throw new Error(`Provider/account không khớp: cần ${account} trên chain ${this.config.chainId}, nhận ${diagnostic.account ?? 'không có account'} trên ${diagnostic.detectedChainId}. Không gửi transaction.`);
      }
    };
    try {
      await this.assertRpcChain();
      const current = await selectWalletProvider(this.config.chainId, selected);
      if (current.provider !== selected.provider) throw new Error('Provider đã thay đổi; Đọc lại từ chain trước khi ký.');
      await verifySigner();
      return await runTransaction({
        expectedChainId: this.config.chainId,
        getChainId: () => wallet.getChainId(),
        outcome: escrowActionOutcome(this.config, account, action),
        prepareSignature: async () => {
          const activation = action.kind === 'activate' ? await guardActivation(this, account) : undefined;
          if (action.kind === 'contribute' || (action.kind === 'approve' && action.amount > 0n && this.guardsApproval())) await this.guardContribution(account);
          const target = action.kind === 'faucet' || action.kind === 'approve'
            ? this.config.mockUSDCAddress
            : this.config.escrowAddress;
          const abi = action.kind === 'faucet' || action.kind === 'approve' ? mockUSDCAbi : milestoneEscrowAbi;
          const call = this.callFor(action);
          const simulation = await simulateBeforeSubmission(() => this.publicClient.simulateContract({
            account,
            address: target,
            abi,
            functionName: call.functionName,
            args: call.args,
            ...(activation ? {blockNumber: activation.blockNumber} : {}),
          } as never));
          await verifySigner();
          if (activation && (await this.publicClient.getBlock({blockNumber: activation.blockNumber})).hash !== activation.blockHash) throw new Error('Snapshot kích hoạt thay đổi; đọc lại chain.');
          if (invalidated) throw new Error('Ví đã đổi phiên; chuẩn bị lại thao tác.');
          return () => wallet.writeContract({...simulation.request, account} as never);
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
    } finally {unwatch();}
  }

  /** An allowance is only useful for contributing, so closed releases and v2 refuse it too. Revoking (0) always works. */
  private guardsApproval() {const {release, superseded} = releaseInfo(this.config); return superseded || release === 'v2';}

  /** Re-read at a fresh block and refuse to sign a contribution the release rules or G2-H1 rule out. */
  private async guardContribution(account: Address) {
    const snapshot = await this.read(account);
    const message = contributionGuardMessage(await readReleaseContributionGuard(this.publicClient, this.config, snapshot));
    if (message) throw new Error(message);
  }

  private callFor(action: ContractAction): {functionName: string; args: readonly unknown[]} {
    switch (action.kind) {
      case 'faucet': return {functionName: 'faucet', args: []};
      case 'approve': return {functionName: 'approve', args: [this.config.escrowAddress, action.amount]};
      case 'contribute': return {functionName: 'contribute', args: [action.amount]};
      case 'activate': return {functionName: 'activateProject', args: []};
      case 'triggerFundingRefund': return {functionName: 'triggerFundingRefund', args: []};
      case 'submitEvidence': return {
        functionName: 'submitEvidence',
        args: [action.milestoneId, action.evidenceHash, action.evidenceURI],
      };
      case 'approveMilestone': return {functionName: 'approveMilestone', args: [action.milestoneId]};
      case 'rejectMilestone': return {functionName: 'rejectMilestone', args: [action.milestoneId]};
      case 'processTimeout': return {functionName: 'processMilestoneTimeout', args: [action.milestoneId]};
      case 'finalize': return {functionName: 'finalizeMilestone', args: [action.milestoneId]};
      case 'withdraw': return {functionName: 'withdrawReleasedFunds', args: []};
      case 'claimRefund': return {functionName: 'claimRefund', args: []};
    }
  }
}
