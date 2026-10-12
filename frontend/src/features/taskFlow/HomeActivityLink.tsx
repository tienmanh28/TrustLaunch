import {Link, useNavigate} from 'react-router-dom';

export const HOME_ESCROW_ANCHOR = 'smart-contract-escrow';
export const HOME_ESCROW_RETURN = `/#${HOME_ESCROW_ANCHOR}`;
export const HOME_ACTIVITY_CONTEXT = {homepageReturn: HOME_ESCROW_RETURN};

/** A fixed, local destination: never navigate to an arbitrary value from state. */
export function isHomeActivityContext(state: unknown): boolean {
  return typeof state === 'object' && state !== null
    && 'homepageReturn' in state && state.homepageReturn === HOME_ESCROW_RETURN;
}

export function HomeActivityLink() {
  const navigate = useNavigate();
  return <Link to="/activity" state={HOME_ACTIVITY_CONTEXT}
    className="tl-action tl-action--secondary tl-link tl-link--action"
    onClick={async event => {
      // Preserve ordinary new-tab / modified-click semantics: those visits have no context.
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      // Replace only the originating entry so native Back also has a semantic destination.
      await navigate(HOME_ESCROW_RETURN, {replace: true});
      await navigate('/activity', {state: HOME_ACTIVITY_CONTEXT});
    }}>Xem hoạt động demo</Link>;
}
