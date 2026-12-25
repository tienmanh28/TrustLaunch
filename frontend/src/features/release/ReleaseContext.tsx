import {createContext, useCallback, useContext, type ReactNode} from 'react';
import {useSearchParams} from 'react-router-dom';
import type {Release} from '../../blockchain/deployments';
import {defaultRelease, registrySource, withRelease} from './releaseRoute';
import {messages} from '../../i18n';

const t = () => messages('core').releaseContext;

const ReleaseContext = createContext<Release | undefined>(undefined);

export function ReleaseProvider({release, children}: {release: Release; children: ReactNode}) {
  return <ReleaseContext.Provider value={release}>{children}</ReleaseContext.Provider>;
}
/** The deployment the surrounding page reads. Outside a page scope this is the current release. */
export function useRelease(): Release {return useContext(ReleaseContext) ?? defaultRelease();}
/** Keeps in-app links on the deployment the visitor is looking at. */
export function useReleasePath() {
  const release = useRelease();
  return useCallback((path: string) => withRelease(path, release), [release]);
}
/** Reads `?registry=` once for a whole page. An unknown value shows no data and no action. */
export function ReleaseScope({children}: {children: ReactNode}) {
  const [query] = useSearchParams();
  const source = registrySource(query);
  if (source === 'unknown' || source === 'legacy') return <UnknownRegistrySource/>;
  return <ReleaseProvider key={source} release={source}>{children}</ReleaseProvider>;
}
export function UnknownRegistrySource() {return <p role="alert">{t().unknownRegistry}</p>;}
