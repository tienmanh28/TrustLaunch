import {mkdtempSync, mkdirSync, writeFileSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {afterEach, expect, it} from 'vitest';
import {scanAssets, scanPublicEnvironment, report} from './public-assets-scan';
const roots: string[] = [];
const fixture = () => {const path = mkdtempSync(join(tmpdir(), 'tl-public-canary-'));roots.push(path);return path;};
afterEach(() => roots.splice(0).forEach(path => rmSync(path, {recursive: true, force: true})));
const canaries = [
  ['private-key-pem', ['-----BEGIN ', 'PRIVATE KEY-----'].join('')],
  ['github-token', 'ghp_' + 'SyntheticCanaryOnly'.repeat(3)],
  ['aws-access-key', 'AKIA' + 'S'.repeat(16)],
  ['slack-token', 'xoxb-' + 'synthetic-canary-only-000000000'],
  ['google-api-key', 'AIza' + 'S'.repeat(35)],
  ['service-api-key', 'sk-proj-' + 'S'.repeat(30)],
  ['jwt-credential', 'eyJ' + 'S'.repeat(12) + '.' + 'N'.repeat(18) + '.' + 'C'.repeat(20)],
  ['literal-secret-assignment', 'client_secret="' + 'SyntheticCanaryOnly'.repeat(2) + '"'],
  ['authenticated-url', 'https://synthetic:canaryonly@example.invalid/rpc'],
  ['credential-query', 'https://example.invalid/?token=SyntheticCanaryOnly'],
  ['server-only-binding', ['PINATA', '_JWT'].join('')],
];
it.each(canaries)('detects synthetic %s with redacted output', (rule, value) => {
  const root = fixture();writeFileSync(join(root, 'bundle.js'), value);
  const result = scanAssets(root);expect(result.findings).toContainEqual({file: 'bundle.js', rule});
  expect(report(result)).not.toContain(value);expect(report(result)).not.toContain('SyntheticCanaryOnly');
});
it.each(['js', 'json', 'html', 'map', 'txt', 'css', 'svg', 'woff2'])('scans %s and nested public files regardless of extension', extension => {
  const root = fixture();mkdirSync(join(root, 'nested'));
  writeFileSync(join(root, 'nested', 'canary.' + extension), canaries[1][1]);
  expect(scanAssets(root).findings[0].rule).toBe('github-token');
});
it('accepts public addresses, hashes, CID and ordinary API names', () => {
  const root = fixture();writeFileSync(join(root, 'public.json'), JSON.stringify({address: '0x' + 'a'.repeat(40), hash: '0x' + 'b'.repeat(64), cid: 'bafkreif4tz4csmv7ll6fiw6r2ald3dg4ktgmhycybo37us7jhxmzlez7ue', function: 'privateKeyToAccount'}));
  expect(scanAssets(root).findings).toEqual([]);
});
it('rejects server Worker or environment artifacts in Pages output', () => {
  const root = fixture();writeFileSync(join(root, '_worker.js'), 'server only');writeFileSync(join(root, '.env'), 'NOT_READ_AS_PRIVATE_CONFIG');
  expect(scanAssets(root).findings.filter(f => f.rule === 'server-artifact')).toHaveLength(2);
});
it('allows declared public env keys and rejects unknown/dynamic access without inspecting values', () => {
  const root = fixture();writeFileSync(join(root, 'config.ts'), 'import.meta.env.VITE_IPFS_PRIMARY_GATEWAY; import.meta.env.VITE_VESTING_RPC_URL; import.meta.env.VITE_VESTING_VAULT_ADDRESS');
  expect(scanPublicEnvironment(root, ['VITE_IPFS_PRIMARY_GATEWAY', 'VITE_VESTING_RPC_URL', 'VITE_VESTING_VAULT_ADDRESS'])).toEqual([]);
  writeFileSync(join(root, 'bad.ts'), 'import.meta.env["VITE_PRIVATE_SECRET"]; import.meta.env[name]');
  expect(scanPublicEnvironment(root, ['VITE_AUTH_TOKEN', 'VITE_VESTING_PRIVATE_KEY']).map(f => f.rule)).toEqual(expect.arrayContaining(['unknown-public-env:VITE_AUTH_TOKEN', 'unknown-public-env:VITE_VESTING_PRIVATE_KEY', 'unknown-public-env:VITE_PRIVATE_SECRET', 'dynamic-public-env-access']));
});
it('refuses an empty distribution instead of reporting a false PASS', () => {
  expect(() => scanAssets(fixture())).toThrow('empty');
});
it('does not cross JavaScript backtick delimiters while scanning URL literals', () => {
  const root = fixture();writeFileSync(join(root, 'bundle.js'), 'const protocol="http://"; const code=`x:y@`;');
  expect(scanAssets(root).findings).toEqual([]);
});
it('still detects a credential URL inside a template literal', () => {
  const root = fixture();writeFileSync(join(root, 'bundle.js'), 'const endpoint=`https://synthetic:canaryonly@example.invalid/rpc`;');
  expect(scanAssets(root).findings).toContainEqual({file: 'bundle.js', rule: 'authenticated-url'});
});
