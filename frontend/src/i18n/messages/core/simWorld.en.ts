import type {Value} from '../../text';
import type vi from './simWorld.vi';

const en: typeof vi = {
  project: 'Project',
  notSimulated: (kind: Value) => `The simulation doesn't have the action ${kind} yet.`,
  creatorPaysFees: 'The creator adds money for review fees',
  othersFundRest: 'Others put in the rest',
  creatorStarts: 'The creator starts the project',
  creatorResubmits: 'The creator submits evidence again',
  creatorSubmits: 'The creator submits evidence',
  creatorGetsPaid: 'The creator gets the money for this milestone',
  reviewerPasses: 'The reviewer decides: Passed',
  creatorTakesBack: 'The creator clears the expired invitation',
  reviewRunsOut: 'The review time runs out with no result',
  reviewerAccepts: 'The reviewer accepts the review',
  creatorInvites: 'The creator invites a reviewer',
  skipDay: 'Skip 24 hours to get test tokens again',
  youAreInvited: 'A creator invites you',
  skipTwoDays: 'Skip 48 hours',
  underfunded: 'Time runs out before the goal is reached',
  creatorLate: 'The creator misses the evidence deadline',
  reviewerFails: 'The reviewer decides: Not passed',
  reviewerSilent: "The reviewer doesn't answer in time",
  halfMore: 'Only half of the rest comes in',
  forgetStart: "Forget to start until it's too late",
  missEvidence: 'Miss the evidence deadline',
  inviteNobody: 'Invite nobody until the review time runs out',
  skipToReviewEnd: 'Skip to the end of the review time',
  nobodyAnswers: 'Nobody answers the invitation',
  letExpire: 'Let the invitation expire',
  answerLate: 'Miss the time to answer',
  finishFast: 'Skip ahead until the project is completed',
};

export default en;
