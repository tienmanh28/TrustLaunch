import type {Address} from 'viem';
import {milestoneEscrowAbi, mockUSDCAbi} from './abi';
import {escrowConfigForProject} from './config';
import {SepoliaGateway} from './gateway';
import {boundedMap} from './readBatch';
import type {RegistryGateway, RegistryProject} from './registryGateway';
import type {OnchainSnapshot} from './types';

export interface PortfolioEntry {project: RegistryProject; state: OnchainSnapshot; refundClaimable: bigint}
export function summarizePortfolio(entries: PortfolioEntry[], account: Address) {
  const created = entries.filter(e => e.project.creator.toLowerCase() === account.toLowerCase());
  const contributed = entries.filter(e => e.state.accountContribution > 0n);
  return {created, contributed,
    contributedTotal: contributed.reduce((sum, e) => sum + e.state.accountContribution, 0n),
    creatorWithdrawable: created.reduce((sum, e) => sum + e.state.creatorWithdrawable, 0n),
    refundClaimable: contributed.reduce((sum, e) => sum + e.refundClaimable, 0n)};
}

// Entire portfolio is pinned to one live block. Any missing escrow fails the aggregate.
export async function readPortfolio(registry: RegistryGateway, account: Address,
  escrowFactory = (project: RegistryProject) => new SepoliaGateway(escrowConfigForProject(registry.config, project.escrow))) {
  const first = await registry.listProjectIds();
  const block = first.snapshotBlock;
  const ids = [...first.projectIds];
  for (let start = 20n; start < first.total; start += 20n) {
    const page = await registry.listProjectIds(start, 20n, block);
    if (page.snapshotBlock !== block || page.total !== first.total) throw new Error('Registry snapshot changed. Refresh portfolio.');
    ids.push(...page.projectIds);
  }
  if (BigInt(ids.length) !== first.total || new Set(ids.map(id => id.toLowerCase())).size !== ids.length)
    throw new Error('Incomplete Registry portfolio.');
  const [ethBalance, tokenBalance, entries] = await Promise.all([
    registry.publicClient.getBalance({address: account, blockNumber: block}),
    registry.publicClient.readContract({address: registry.config.mockUSDCAddress, abi: mockUSDCAbi, functionName: 'balanceOf', args: [account], blockNumber: block}),
    boundedMap(ids, 3, async id => {
      const project = await registry.readProject(id, block);
      const state = await escrowFactory(project).read(account, block);
      if (state.blockNumber !== block || state.account?.toLowerCase() !== account.toLowerCase()
        || state.creator.toLowerCase() !== project.creator.toLowerCase()) throw new Error('Portfolio account/block mismatch.');
      let refundClaimable = 0n;
      if (state.projectState === 2 && state.accountContribution > 0n && !state.accountRefundClaimed) {
        const principal = await registry.publicClient.readContract({address: project.escrow, abi: milestoneEscrowAbi,
          functionName: 'remainingRefundPrincipal', blockNumber: block});
        if (principal <= 0n || state.accountContribution > principal) throw new Error('Invalid refund principal.');
        refundClaimable = state.accountContribution === principal ? state.remainingRefundPool
          : state.remainingRefundPool * state.accountContribution / principal;
      }
      return {project, state, refundClaimable};
    }),
  ]);
  return {account, block, ethBalance, tokenBalance, ...summarizePortfolio(entries, account)};
}
