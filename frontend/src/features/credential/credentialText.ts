import {createElement} from 'react';
import type {CredentialIneligibleReason} from '../../blockchain/credential';
import {PROJECT_LABELS} from '../escrow/projectLabels';
import {messages, useLocale} from '../../i18n';

const t = () => messages('sepolia').credentialText;

/** MilestoneEscrow.ProjectState labels (Funding, Active, Refundable, Completed), worded like the project cards. */

/** Why issue() would revert for this project at the read block; text only, never used for eligibility decisions. */
export function credentialIneligibleText(reason: CredentialIneligibleReason, projectState: number): string {
  if (reason === 'reviewer-not-coordinator') return t().notCoordinator;
  if (projectState === 2) return t().refundable;
  return t().notCompleted(PROJECT_LABELS[projectState] ?? `#${projectState}`);
}

function CredentialScopeNote() {useLocale(); return t().scope;}
/** §8 of the CredentialNFT spec: the badge proves an on-chain lifecycle, not project quality. An element, so it reads the current language when it renders. */
export const CREDENTIAL_SCOPE_NOTE = createElement(CredentialScopeNote);
