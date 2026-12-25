import type {Value} from '../../text';
import type vi from './credentialText.vi';

const en: typeof vi = {
  notCoordinator: "The escrow's reviewer isn't the ReviewCoordinator (the staked reviewer system), so the project isn't eligible.",
  refundable: "The project ended with refunds open. That state can't change to completed, so the project will never be eligible.",
  notCompleted: (PROJECT_LABELS: Value) => `The project isn't completed yet (current state: ${PROJECT_LABELS}). A credential is issued only once the last milestone is finalized.`,
  scope: "The credential confirms that the project went through its whole on-chain lifecycle through the ReviewCoordinator; it doesn't prove the project's quality. Look at the funding goal and the number of milestones to judge the scale yourself.",
};

export default en;
