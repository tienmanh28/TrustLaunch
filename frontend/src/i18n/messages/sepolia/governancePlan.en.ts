import type vi from './governancePlan.vi';

const en: typeof vi = {
  governorNotInManifest: "The governor isn't in the manifest.",
  extraFields: 'Arbitrary transaction fields are rejected.',
  descriptionLength: 'The description must have 1–1000 characters.',
  votingOnly: "Voting-only governors can't queue/execute.",
};

export default en;
