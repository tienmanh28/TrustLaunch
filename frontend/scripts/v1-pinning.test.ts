import {execFileSync} from 'node:child_process';
import {mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join, resolve} from 'node:path';
import {build, type BuildOptions, type Plugin} from 'esbuild';
import {afterAll, beforeAll, describe, expect, it} from 'vitest';
import {V2_TEST_STACK, v2TestBundle} from '../src/blockchain/deployments.test-support';

// Scripts written for v1 must read v1 whatever the chain index says. Each check compares the real bundle with one
// where a (fake) v2 manifest is current. The probe runs in a plain process, like the scripts, not inside Vite.
const root = resolve(import.meta.dirname, '..');
const BUNDLE = /deploymentBundle\.json$/;
const V2_TOOLING = /^(v2-|sync-deployments|\.)/;
const v1Scripts = readdirSync(import.meta.dirname).filter(name => /\.(ts|mjs|cjs)$/.test(name) && !name.endsWith('.test.ts') && !V2_TOOLING.test(name));
const temp = mkdtempSync(join(tmpdir(), 'v1-pinning-'));
afterAll(() => rmSync(temp, {recursive: true, force: true}));

const bundleAs = (contents?: string): Plugin => ({name: 'deployment-bundle', setup: api => {if (contents) api.onLoad({filter: BUNDLE}, () => ({contents, loader: 'json'}));}});
const options: BuildOptions = {bundle: true, platform: 'node', format: 'esm', logLevel: 'silent', absWorkingDir: root, external: ['bun:*'], loader: {'.css': 'empty'}};
let modules: string[] = [], affected: string[] = [];

beforeAll(async () => {
  const used = new Set<string>();
  for (const name of v1Scripts) {
    const result = await build({...options, entryPoints: [`scripts/${name}`], write: false, metafile: true, packages: 'external'}).catch(() => undefined);
    if (!result) continue; // two old browser scripts import Playwright from a /tmp path that no longer exists
    const inputs = Object.keys(result.metafile.inputs);
    if (!inputs.some(path => BUNDLE.test(path))) continue;
    affected.push(name);
    for (const path of inputs) if (/^src\/blockchain\/[^/]+\.ts$/.test(path)) used.add(path);
  }
  modules = [...used].sort();
}, 120_000);

/** Every constant exported by the modules the v1 scripts load, and every address a config reader returns by default. */
async function probe(label: string, contents?: string): Promise<Record<string, string>> {
  const source = `${modules.map((path, i) => `import * as m${i} from './${path}';`).join('\n')}
    const text = value => JSON.stringify(value, (_, item) => typeof item === 'bigint' ? item + 'n' : typeof item === 'function' ? undefined : item) ?? 'undefined';
    const out = {};
    for (const [path, module] of [${modules.map((path, i) => `['${path}', m${i}]`).join(',')}]) for (const [name, value] of Object.entries(module)) {
      if (typeof value !== 'function') out[path + ':' + name] = text(value);
      else if (/^read\\w*Config$/.test(name)) out[path + ':' + name + '()'] = text(value());
    }
    console.log(JSON.stringify(out));`;
  const file = join(temp, `${label}.mjs`);
  // Bun, which runs these scripts, exposes import.meta.env as process.env: no DEV or MODE from Vite.
  const result = await build({...options, stdin: {contents: source, resolveDir: root, loader: 'js'}, write: false, define: {'import.meta.env': '{}'}, plugins: [bundleAs(contents)]});
  writeFileSync(file, result.outputFiles![0].text);
  return JSON.parse(execFileSync(process.execPath, [file], {encoding: 'utf8', maxBuffer: 1 << 28})) as Record<string, string>;
}

describe('v1 scripts once a v2 manifest is current', () => {
  it('covers the scripts that load the deployment bundle', () => {
    expect(affected.length).toBeGreaterThanOrEqual(50);
    expect(modules).toEqual(expect.arrayContaining(['src/blockchain/config.ts', 'src/blockchain/abi.ts', 'src/blockchain/registry.ts']));
  });

  it('resolve the same addresses and the same ABIs', async () => {
    const before = await probe('v1'), after = await probe('v2', JSON.stringify(v2TestBundle()));
    expect(before['src/blockchain/config.ts:readRegistryConfig()']).toContain('registryAddress');
    expect(Object.keys(after)).toEqual(Object.keys(before));
    expect(Object.keys(after).filter(key => after[key] !== before[key])).toEqual([]);
    for (const address of [V2_TEST_STACK.registry, V2_TEST_STACK.coordinator, V2_TEST_STACK.staking, V2_TEST_STACK.credential]) expect(JSON.stringify(after)).not.toContain(address);
  }, 60_000);

  it('browser scripts that open the Sepolia pages name the v1 Registry', () => {
    // Anvil scripts (own fixture stack, chain 31337) have no release; /sepolia/create has no v1 form once v2 is current.
    const anvil = /31337|VITE_ONCHAIN|browser-review-/;
    const open = v1Scripts.filter(name => name.endsWith('.cjs')).flatMap(name => {
      const text = readFileSync(join(import.meta.dirname, name), 'utf8');
      if (anvil.test(name) || anvil.test(text)) return [];
      return [...text.matchAll(/(?:goto|nav|go)\([^;]*?\/sepolia\/(?:projects|dashboard|reviewer)[^;]*?\)/g)].filter(match => !match[0].includes('registry=')).map(match => `${name}: ${match[0]}`);
    });
    expect(open).toEqual([]);
  });
});
