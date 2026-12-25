import {isAddress} from 'viem';
import {messages} from '../../i18n';

const t = () => messages('full').createDraft;
export const CREATE_DRAFT_KEY = 'trustlaunch:create-draft:v1';
export interface CreateDraftFields {
  slug: string; title: string; description: string; reviewer: string; goal: string;
  fundingDeadline: string; reviewPeriod: string; retryPeriod: string; metadataURI: string;
  phase3: boolean; step: number;
  milestones: {allocation: string; submissionDeadline: string; criteria: string}[];
}
export interface CreateDraft {version: 1; chainId: number; registryAddress: string; account?: string; fields: CreateDraftFields}
export function loadCreateDraft(): {draft?: CreateDraft; notice?: string} {
  try {
    const raw = sessionStorage.getItem(CREATE_DRAFT_KEY);
    if (!raw) return {};
    if (raw.length > 200000) throw new Error();
    const d = JSON.parse(raw);
    const f = d?.fields;
    if (d?.version !== 1 || ![11155111, 31337].includes(d.chainId) || !isAddress(d.registryAddress)
      || (d.account !== undefined && !isAddress(d.account)) || !f
      || !['slug','title','description','reviewer','goal','fundingDeadline','reviewPeriod','retryPeriod','metadataURI'].every(k => typeof f[k] === 'string' && f[k].length <= 20000)
      || typeof f.phase3 !== 'boolean' || !Number.isInteger(f.step) || f.step < 0 || f.step > 4
      || !Array.isArray(f.milestones) || !f.milestones.length || f.milestones.length > 100
      || !f.milestones.every((m: any) => m && ['allocation','submissionDeadline','criteria'].every(k => typeof m[k] === 'string' && m[k].length <= 20000))) throw new Error();
    // Rebuild a whitelist, never restore secrets, transaction state or unknown properties.
    const fields = Object.fromEntries(['slug','title','description','reviewer','goal','fundingDeadline','reviewPeriod','retryPeriod','metadataURI','phase3','step'].map(k => [k,f[k]])) as unknown as CreateDraftFields;
    fields.milestones = f.milestones.map((m: any) => ({allocation:m.allocation,submissionDeadline:m.submissionDeadline,criteria:m.criteria}));
    return {draft:{version:1,chainId:d.chainId,registryAddress:d.registryAddress,account:d.account,fields}};
  } catch {return {notice:t().incompatible};}
}
export function saveCreateDraft(draft: CreateDraft) {
  try {sessionStorage.setItem(CREATE_DRAFT_KEY, JSON.stringify(draft));return true;} catch {return false;}
}
export function clearCreateDraft() {try {sessionStorage.removeItem(CREATE_DRAFT_KEY);return true;} catch {return false;}}
