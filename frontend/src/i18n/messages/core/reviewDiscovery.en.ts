import type vi from './reviewDiscovery.vi';

const en: typeof vi = {
  blockUnread: 'The canonical block could not be read yet.',
  deploymentAhead: 'The configured deployment block is later than the latest block on the chain.',
  reorg: 'The blockchain was reorganized while your invitations were being read. Read the blockchain again.',
};

export default en;
