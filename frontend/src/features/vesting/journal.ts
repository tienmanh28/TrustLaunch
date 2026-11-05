import {isAddress, zeroAddress, type Address, type Hash} from 'viem';
import type {VestingConfig} from './config';
export type ClaimJournal = {sender: Address; hash?: Hash; phase: 'awaiting_signature' | 'pending' | 'submission_unknown' | 'confirmation_unknown'};
export function journalKey(c: VestingConfig) {return `trustlaunch:vesting:${c.chainId}:${c.vault.toLowerCase()}`;}
export function loadClaimJournal(c: VestingConfig): ClaimJournal | undefined {
  try {
    const raw = sessionStorage.getItem(journalKey(c));
    if (raw === null) return;
    const v = JSON.parse(raw);
    if (v && isAddress(v.sender) && ['awaiting_signature', 'pending', 'submission_unknown', 'confirmation_unknown'].includes(v.phase)
      && (v.hash === undefined || /^0x[0-9a-fA-F]{64}$/.test(v.hash))) return v;
  } catch { /* Preserve an unknown lock rather than treating unreadable pending state as absence. */ }
  // No sender/hash can be trusted, so only manual wallet-history reconciliation is possible.
  return {sender: zeroAddress, phase: 'submission_unknown'};
}
export function saveClaimJournal(c: VestingConfig, value?: ClaimJournal) {
  if (value) sessionStorage.setItem(journalKey(c), JSON.stringify(value));
  else sessionStorage.removeItem(journalKey(c));
}
