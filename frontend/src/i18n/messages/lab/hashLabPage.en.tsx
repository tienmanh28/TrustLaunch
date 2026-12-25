import type {ReactNode} from 'react';
import {plural, type Wrap} from '../../text';
import type vi from './hashLabPage.vi';

const en: typeof vi = {
  recomputed: 'Recomputed in your browser',
  recorded: 'Value recorded on-chain',
  match: '✓ Exact match',
  noMatch: '✗ No match',
  checkYourself: 'Check it yourself: ',
  fileTooLarge: 'This file is larger than 5 MB. Choose a smaller one.',
  eyebrow: 'PHASE 6 · LEARNING TOOL',
  title: 'Hash Lab: use a hash to “seal” content',
  intro: (term: ReactNode) => <>A learning page that runs entirely in your browser: no wallet, no transactions, no connection to a blockchain (it makes no {term} calls).</>,
  usage: (term: ReactNode, term2: ReactNode, term3: ReactNode, term4: ReactNode) => <>In TrustLaunch, {term} is used for each <strong>{term2} and identifier</strong>: milestone evidence, metadata, {term3}, {term4}. This hash lab doesn't mine blocks. You can open the separate PoW and PoS simulations from the list of labs.</>,
  computeLabel: 'Compute a hash',
  computeTitle: '1. Compute a hash',
  text: 'Text',
  chooseFile: 'Or choose a file (read only in your browser, never uploaded)',
  removeFile: 'Remove the file and use the text again',
  keccakNote: ' (the function Ethereum and TrustLaunch use)',
  shaLabel: (term: Wrap) => <>{term('SHA-256')} (for comparison)</>,
  shaExplain: 'Another widely used hash function, shown here to compare with Keccak-256.',
  fileCommitment: (hash: ReactNode, byteLength: ReactNode) => <>If you submit this file as milestone evidence, the DApp commits to <span className="font-mono break-all">{hash}</span> ({byteLength} {plural(byteLength,'byte','bytes')}), exactly the Keccak-256 value above.</>,
  fileNotAllowed: (error: ReactNode) => <>The DApp only accepts evidence files from 1 byte to 1 MB, so this file can't be used as evidence ({error}).</>,
  avalancheLabel: 'Avalanche effect',
  avalancheTitle: '2. Avalanche effect',
  hideComparison: 'Hide the comparison',
  flipBit: 'Flip 1 bit of the text and compare the hashes',
  originalText: 'Original text',
  flippedText: 'First character with 1 bit flipped',
  originalHash: 'Original Keccak-256',
  flippedHash: 'Keccak-256 after the flip',
  bitsChanged: (changedBits: ReactNode, totalBits: ReactNode) => <><strong>{changedBits}/{totalBits}</strong> bits of the hash changed (usually about half). That's why even a tiny edit to evidence gives a completely different hash.</>,
  realLabel: 'Check a real commitment',
  realTitle: '3. Check a real commitment on Sepolia',
  realIntro: (term: ReactNode, term2: ReactNode) => <>Recompute two identifiers recorded on-chain from public data, using the exact formula in the contract. This page doesn't read the chain: the expected value is a verified record, with links to the transaction ({term}) and {term2} so you can check it yourself.</>,
  projectIdTitle: 'projectId of project D2 (ProjectRegistry)',
  createTx: 'Project creation transaction (tx), ProjectCreated event',
  tokenIdTitle: 'tokenId of the D2 credential (CredentialNFT)',
  mintTx: 'Credential mint transaction (tx)',
};

export default en;
