import {isAddress, type Address, type Hash} from 'viem';
import type {VestingConfig} from './config';
export type ClaimJournal = {sender: Address; hash?: Hash; phase: 'awaiting_signature' | 'pending' | 'submission_unknown' | 'confirmation_unknown'};
export function journalKey(c: VestingConfig) {return `trustlaunch:vesting:${c.chainId}:${c.vault.toLowerCase()}`;}
export function loadClaimJournal(c: VestingConfig): ClaimJournal | undefined {
  try {
    const v = JSON.parse(sessionStorage.getItem(journalKey(c)) ?? 'null');
    if (v && isAddress(v.sender) && ['awaiting_signature', 'pending', 'submission_unknown', 'confirmation_unknown'].includes(v.phase)
      && (v.hash === undefined || /^0x[0-9a-fA-F]{64}$/.test(v.hash))) return v;
  } catch { /* Storage is never signing authority; failure is checked before dispatch. */ }
}
export function saveClaimJournal(c: VestingConfig, value?: ClaimJournal) {
  if (value) sessionStorage.setItem(journalKey(c), JSON.stringify(value));
  else sessionStorage.removeItem(journalKey(c));
}
