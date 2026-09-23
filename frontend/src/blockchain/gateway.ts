import {
  createPublicClient,
  createWalletClient,
  custom,
  http,
  type Address,
  type EIP1193Provider,
  type Hash,
  type Hex,
} from 'viem';
import {sepolia} from 'viem/chains';
import {milestoneEscrowAbi, mockUSDCAbi} from './abi';
import {SEPOLIA_CHAIN_ID, type OnchainConfig} from './config';
import {runTransaction} from './transactions';
import type {OnchainMilestone, OnchainSnapshot, TransactionUpdate} from './types';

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

function injectedProvider(): EIP1193Provider {
  if (!window.ethereum) throw new Error('Không tìm thấy ví EIP-1193. Hãy cài MetaMask hoặc ví tương thích.');
  return window.ethereum;
}

export class SepoliaGateway {
  readonly publicClient;

  constructor(readonly config: OnchainConfig) {
    this.publicClient = createPublicClient({
      chain: sepolia,
      transport: http(config.rpcUrl),
    });
  }

  private walletClient() {
    return createWalletClient({chain: sepolia, transport: custom(injectedProvider())});
  }

  async connect(): Promise<{account: Address; chainId: number}> {
    const wallet = this.walletClient();
    const [account] = await wallet.requestAddresses();
    if (!account) throw new Error('Ví không trả về account nào.');
    return {account, chainId: await wallet.getChainId()};
  }

  async authorizedAccount(): Promise<{account?: Address; chainId?: number}> {
    if (!window.ethereum) return {};
    const wallet = this.walletClient();
    const [account] = await wallet.getAddresses();
    return {account, chainId: await wallet.getChainId()};
  }

  async switchToSepolia(): Promise<void> {
    await this.walletClient().switchChain({id: SEPOLIA_CHAIN_ID});
  }

  async read(account?: Address): Promise<OnchainSnapshot> {
    const tokenCode = await this.publicClient.getCode({address: this.config.mockUSDCAddress});
    const escrowCode = await this.publicClient.getCode({address: this.config.escrowAddress});
    if (!tokenCode || tokenCode === '0x' || !escrowCode || escrowCode === '0x') {
      throw new Error('Không tìm thấy bytecode tại địa chỉ cấu hình trên Sepolia.');
    }

    const escrow = this.config.escrowAddress;
    const readEscrow = <T>(functionName: string, args?: readonly unknown[]) =>
      this.publicClient.readContract({
        address: escrow,
        abi: milestoneEscrowAbi,
        functionName,
        args,
      } as never) as Promise<T>;

    const [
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
    ] = await Promise.all([
      readEscrow<Address>('creator'),
      readEscrow<Address>('reviewer'),
      readEscrow<Address>('fundingToken'),
      readEscrow<bigint>('fundingGoal'),
      readEscrow<bigint>('fundingDeadline'),
      readEscrow<bigint>('reviewPeriod'),
      readEscrow<bigint>('retryPeriod'),
      readEscrow<number>('projectState'),
      readEscrow<bigint>('currentMilestoneId'),
      readEscrow<bigint>('totalContributed'),
      readEscrow<bigint>('totalReleaseCredited'),
      readEscrow<bigint>('creatorWithdrawable'),
      readEscrow<bigint>('totalCreatorWithdrawn'),
      readEscrow<bigint>('remainingRefundPool'),
      readEscrow<bigint>('totalRefunded'),
      readEscrow<bigint>('milestoneCount'),
    ]);

    if (fundingToken.toLowerCase() !== this.config.mockUSDCAddress.toLowerCase()) {
      throw new Error('Escrow fundingToken không khớp với MockUSDC trong cấu hình.');
    }

    const milestones = await Promise.all(
      Array.from({length: Number(milestoneCount)}, async (_, index) => {
        const value = await readEscrow<OnchainMilestone>(
          'getMilestone',
          [BigInt(index)],
        );
        return value;
      }),
    );

    const [accountEthBalance, accountTokenBalance, accountAllowance, accountContribution, accountRefundClaimed] =
      account
        ? await Promise.all([
            this.publicClient.getBalance({address: account}),
            this.publicClient.readContract({
              address: this.config.mockUSDCAddress,
              abi: mockUSDCAbi,
              functionName: 'balanceOf',
              args: [account],
            }),
            this.publicClient.readContract({
              address: this.config.mockUSDCAddress,
              abi: mockUSDCAbi,
              functionName: 'allowance',
              args: [account, escrow],
            }),
            readEscrow<bigint>('contributions', [account]),
            readEscrow<boolean>('refundClaimed', [account]),
          ])
        : [0n, 0n, 0n, 0n, false] as const;

    return {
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
      milestones,
      account,
      accountEthBalance,
      accountTokenBalance,
      accountAllowance,
      accountContribution,
      accountRefundClaimed,
    };
  }

  async execute(account: Address, action: ContractAction, onUpdate: (update: TransactionUpdate) => void) {
    const wallet = this.walletClient();
    return runTransaction({
      expectedChainId: this.config.chainId,
      getChainId: () => wallet.getChainId(),
      requestSignature: async (): Promise<Hash> => {
        const target = action.kind === 'faucet' || action.kind === 'approve'
          ? this.config.mockUSDCAddress
          : this.config.escrowAddress;
        const abi = action.kind === 'faucet' || action.kind === 'approve' ? mockUSDCAbi : milestoneEscrowAbi;
        const call = this.callFor(action);
        const simulation = await this.publicClient.simulateContract({
          account,
          address: target,
          abi,
          functionName: call.functionName,
          args: call.args,
        } as never);
        return wallet.writeContract({...simulation.request, account} as never);
      },
      waitForReceipt: hash => this.publicClient.waitForTransactionReceipt({hash}),
      onUpdate,
    });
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
