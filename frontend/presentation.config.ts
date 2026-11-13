export type PresentationTarget = {presentation: 'full-dapp' | 'owner-review'; outDir: 'dist' | 'dist-full'};

/**
 * Build targets are checked-in policy, never inferred from URL, storage or wallet state.
 * `owner` is the single published website (internal policy id `owner-review`: Demo plus
 * read-only Sepolia; wallet identity reads only after an explicit click; no signing).
 * `full` is the local-only Full DApp regression build and is never published.
 */
export function resolvePresentationTarget(command: string, mode: string, targets: unknown, override?: string): PresentationTarget {
  // Preserve the existing Full DApp unit suite without enabling an implicit production target.
  const name = command === 'serve' && mode === 'test' ? 'full' : mode;
  if (name !== 'full' && name !== 'owner') throw new Error('Select an explicit presentation target: --mode owner (published website) or --mode full (local Full DApp).');
  const expected = name === 'owner'
    ? {presentation: 'owner-review', outDir: 'dist'} as const
    : {presentation: 'full-dapp', outDir: 'dist-full'} as const;
  const value = (targets as Record<string, PresentationTarget> | null)?.[name];
  if (!value || value.presentation !== expected.presentation || value.outDir !== expected.outDir)
    throw new Error('Missing or inconsistent presentation target; refusing to build/serve.');
  if (override !== undefined && override !== expected.presentation)
    throw new Error('VITE_APP_PRESENTATION conflicts with the selected presentation target.');
  return expected;
}
