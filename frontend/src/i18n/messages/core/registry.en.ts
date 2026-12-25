import type {Value} from '../../text';
import type vi from './registry.vi';

const en: typeof vi = {
  slug: 'The short name must have 3 to 64 lowercase letters, numbers or single hyphens between them.',
  reviewer: 'The reviewer must be different from the creator and must not be the zero address.',
  terms: 'The funding goal or a time limit is not valid.',
  uriLength: 'The metadata URI must be 1 to 256 bytes long.',
  milestoneCount: 'The number of milestones does not match the metadata.',
  milestoneTerms: (index: Value) => `Milestone ${index} has an amount or a deadline that is not valid.`,
  allocationTotal: 'The milestone amounts must add up to the funding goal.',
  metadataIncomplete: 'The metadata is missing a title, a description or the criteria of a milestone.',
  metadataMismatch: 'The metadata at this URI does not match the fingerprint (hash) recorded on the blockchain.',
  metadataInvalid: 'The metadata is not valid.',
  metadataFormat: 'The metadata does not follow format version 1.',
  ipfsUri: 'The metadata IPFS URI must contain a valid file CID, without a path or a gateway URL.',
  uriInvalid: 'The metadata URI is not valid.',
  uriProtocol: 'The metadata URI must use HTTPS or IPFS. Local HTTP only works on Anvil.',
  uriPrivate: 'A metadata URI on Sepolia must not point to localhost or a private network.',
  metadataHttp: (status: Value) => `Could not load the metadata: HTTP ${status}.`,
  metadataTooLarge: 'The metadata is larger than 1 MB.',
  metadataUnread: 'Could not load the metadata.',
};

export default en;
