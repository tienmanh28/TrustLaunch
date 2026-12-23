import {configuredChainId} from '../../blockchain/config';
import {currentRelease, type Release} from '../../blockchain/deployments';
import {v2Available} from '../../blockchain/releases';

export type RegistrySource = Release | 'legacy' | 'unknown';

export function defaultRelease(): Release {return currentRelease(configuredChainId());}

/** Which deployment `?registry=` selects. No value = the release the chain index marks as current. */
export function registrySource(query: URLSearchParams): RegistrySource {
  if (!query.has('registry')) return defaultRelease();
  const value = query.get('registry');
  if (value === 'v1' || value === 'legacy') return value;
  return value === 'v2' && v2Available() ? 'v2' : 'unknown';
}

/** Adds `registry=<release>` to an in-app path, only when that release is not the current one. A path that already names its Registry keeps it. */
export function withRelease(path: string, release: Release): string {
  const [base, hash] = path.split('#');
  const [pathname, search] = base.split('?');
  const query = new URLSearchParams(search);
  if (query.has('registry')) return path;
  if (release !== defaultRelease()) query.set('registry', release);
  const text = query.toString();
  return `${pathname}${text ? `?${text}` : ''}${hash ? `#${hash}` : ''}`;
}
