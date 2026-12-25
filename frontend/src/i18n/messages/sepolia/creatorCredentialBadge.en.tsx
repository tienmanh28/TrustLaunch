import type {ReactNode} from 'react';
import {plural} from '../../text';
import type vi from './creatorCredentialBadge.vi';

const en: typeof vi = {
  loading: 'Reading the completion credential…',
  readFailed: "Couldn't read the credential status from the chain; there's no conclusion yet. Press “Refresh my projects” to try again.",
  unverified: "Couldn't verify the bytecode or the issuer binding; there's no conclusion about the credential yet.",
  title: 'Project completion credential',
  issued: '✓ Credential issued · Project completed',
  summary: (musdc: ReactNode, milestoneCount: ReactNode, issuedAtBlock: ReactNode) => <>Funding goal {musdc} · {milestoneCount} {plural(milestoneCount,'milestone','milestones')} · issued at block {issuedAtBlock}</>,
  scope: (CREDENTIAL_SCOPE_NOTE: ReactNode) => <>{CREDENTIAL_SCOPE_NOTE} It can't be transferred or revoked.</>,
  eligible: 'Eligible, credential not minted yet',
  readOnly: "Testnet, read-only. Minting isn't open on the website.",
  mintNote: "Minting is a transaction; anyone can press it, but the credential always goes to the Creator's wallet.",
  openToMint: 'Open the project to mint',
  ineligible: 'Not eligible for a credential yet.',
};

export default en;
