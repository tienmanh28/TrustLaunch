import {Navigate, useParams, useSearchParams} from 'react-router-dom';
import type {Hash} from 'viem';
import {BEGINNER_PATH, BeginnerFlow} from './BeginnerFlow';
import {flowByPath} from './steps';
import type {Role} from './types';
import {useLiveBackend} from './useLiveBackend';

/** The address bar only remembers which project is open. Every step is worked out again from the chain. */
function Live({role}: {role: Role}) {
  const [params, setParams] = useSearchParams();
  const given = params.get('du-an'), projectId = given && /^0x[0-9a-fA-F]{64}$/.test(given) ? given.toLowerCase() as Hash : undefined;
  const set = (name: string, value?: string) => setParams(previous => {
    const next = new URLSearchParams(previous);
    if (value) next.set(name, value); else next.delete(name);
    return next;
  }, {replace: true});
  const backend = useLiveBackend(role, projectId, id => set('du-an', id));
  return <BeginnerFlow role={role} backend={backend} leaving={params.get('rut-coc') === '1'} onLeaving={value => set('rut-coc', value ? '1' : undefined)}/>;
}
export function LiveBeginnerPage() {
  const flow = flowByPath(useParams().flow);
  return flow ? <Live key={flow.role} role={flow.role}/> : <Navigate to={BEGINNER_PATH} replace/>;
}
