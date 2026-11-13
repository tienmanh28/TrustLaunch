export type PresentationTarget = {presentation: 'portfolio-public' | 'full-dapp' | 'owner-review'; outDir: 'dist' | 'dist-full' | 'dist-owner'};

/** Build targets are checked-in policy, never inferred from URL, storage or wallet state. */
export function resolvePresentationTarget(command: string, mode: string, targets: unknown, override?: string): PresentationTarget {
  // Preserve the existing Full DApp unit suite without enabling an implicit production target.
  const name = command === 'serve' && mode === 'test' ? 'full' : mode;
  if (name !== 'portfolio' && name !== 'full' && name !== 'owner') throw new Error('Select an explicit presentation target: --mode portfolio, --mode full or --mode owner.');
  const expected = name === 'portfolio'
    ? {presentation: 'portfolio-public', outDir: 'dist'} as const
    : name === 'owner' ? {presentation: 'owner-review', outDir: 'dist-owner'} as const
    : {presentation: 'full-dapp', outDir: 'dist-full'} as const;
  const value = (targets as Record<string, PresentationTarget> | null)?.[name];
  if (!value || value.presentation !== expected.presentation || value.outDir !== expected.outDir)
    throw new Error('Missing or inconsistent presentation target; refusing to build/serve.');
  if (override !== undefined && override !== expected.presentation)
    throw new Error('VITE_APP_PRESENTATION conflicts with the selected presentation target.');
  return expected;
}
