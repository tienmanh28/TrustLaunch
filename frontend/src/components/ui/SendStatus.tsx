import {messages} from '../../i18n';

const t = () => messages('core').sendStatus;
/** The one sentence shown while the chain is read again in the background. */
export const updatingNote = () => t().updating;
/** Why the send-to-wallet button is waiting. A dimmed button never stands alone. */
export function SendStatus({blocked, updating = false, id}: {blocked?: boolean; updating?: boolean; id?: string}) {
  if (!blocked) return null;
  return <p id={id} role="status" className="send-status text-sm">{updating
    ? t().updatingKept
    : t().verifying}</p>;
}
