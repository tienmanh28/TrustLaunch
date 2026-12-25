import {readFileSync} from 'node:fs';
import {expect, it} from 'vitest';
import {glossary, glossaryEntry, type GlossaryKey} from './glossary';

const source = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');
const imports = (code: string) => [...code.matchAll(/^import\s[^'"]*['"]([^'"]+)['"]/gm)].map(match => match[1]);

it('has unique keys and terms, each with a non-empty explanation', () => {
  expect(new Set(glossary.map(entry => entry.key)).size).toBe(glossary.length);
  expect(new Set(glossary.map(entry => entry.term.toLowerCase())).size).toBe(glossary.length);
  for (const entry of glossary) {
    expect(entry.key, entry.term).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
    expect(entry.term.trim()).toBe(entry.term);
    expect(entry.explain.trim().length, entry.key).toBeGreaterThan(10);
    expect(entry.explain, entry.key).toMatch(/[.)]$/);
  }
});

it('covers the original beginner terms and every term added by the copy survey', () => {
  const required: GlossaryKey[] = [
    'approve', 'escrow', 'stake', 'collateral', 'reviewer', 'evidence', 'evidence-hash', 'cid', 'ipfs', 'slash', 'timeout',
    'refundable', 'milestone', 'reward', 'wallet', 'network', 'gas', 'transaction-hash', 'smart-contract',
    'hash', 'keccak-256', 'commitment', 'project-id', 'token-id', 'finalize', 'receipt', 'block', 'rpc', 'sepolia', 'musdc',
    'registry', 'coordinator', 'allowance', 'quorum', 'timelock', 'delegate', 'vote-snapshot', 'vesting', 'cliff',
    'beneficiary', 'nft', 'mint', 'soulbound', 'tx', 'event', 'completed', 'creator', 'activation-window', 'superseded',
  ];
  expect(glossary.map(entry => entry.key)).toEqual(required);
  expect(glossaryEntry('keccak-256')).toEqual({key: 'keccak-256', term: 'Keccak-256', explain: expect.stringContaining('Ethereum')});
  expect(() => glossaryEntry('not-a-term' as GlossaryKey)).toThrow(/Unknown glossary key/);
});

it('keeps the glossary and Term free of Full DApp dependencies so the public bundle can use them', () => {
  expect(imports(source('./glossary.ts'))).toEqual(['../../i18n']);
  expect(imports(source('./Term.tsx')).sort()).toEqual(['../layout/useBoundedPopover', './glossary', './term.css', 'react']);
  expect(imports(source('../layout/useBoundedPopover.ts'))).toEqual(['react']);
});
