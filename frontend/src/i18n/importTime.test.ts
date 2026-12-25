// @vitest-environment happy-dom
import {expect, it, vi} from 'vitest';

/**
 * A page file and its texts travel separately, so either may arrive first. A module that reads a text while it is being
 * imported works only when the texts win that race; on a slow connection the visitor would get the error screen.
 */
vi.mock('./index', async original => ({...await original<typeof import('./index')>(), messages: (name: string) => {throw new Error(`Texts "${name}" read at import time`);}}));

const modules = import.meta.glob(['../**/*.{ts,tsx}', '!../**/*.test.{ts,tsx}', '!../**/*.d.ts', '!../indexer/**', '!../preflight/**', '!../test/**', '!../main.tsx', '!../i18n/index.ts']);
it('no module reads a text while it is being imported', async () => {
  const early: string[] = [];
  for (const [path, load] of Object.entries(modules)) try {await load();} catch (error) {if (String(error).includes('read at import time')) early.push(`${path}: ${String(error)}`);  else early.push(`${path}: OTHER ${String(error).slice(0, 160)}`);}
  expect(Object.keys(modules).length).toBeGreaterThan(300);
  expect(early).toEqual([]);
}, 120_000);
