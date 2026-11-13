/**
 * The website used to serve its feature experience under /owner/. It is now one
 * site at the domain root. Old /owner/* links load the same app (Pages SPA
 * fallback) and are rewritten in place to the root path, keeping query and hash.
 * This is navigation only: it grants no wallet or transaction authority.
 */
export const LEGACY_OWNER_PREFIX = '/owner';
export function canonicalFromLegacyOwner(pathname: string): string | undefined {
  if (pathname !== LEGACY_OWNER_PREFIX && !pathname.startsWith(LEGACY_OWNER_PREFIX + '/')) return undefined;
  return pathname.slice(LEGACY_OWNER_PREFIX.length) || '/';
}
export function canonicalizeLegacyOwnerLocation(loc: Pick<Location, 'pathname' | 'search' | 'hash'> = window.location, history: Pick<History, 'replaceState' | 'state'> = window.history) {
  const path = canonicalFromLegacyOwner(loc.pathname);
  if (path === undefined) return false;
  history.replaceState(history.state, '', path + loc.search + loc.hash);
  return true;
}
