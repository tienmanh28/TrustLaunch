import {afterEach, describe, expect, it, vi} from 'vitest';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {generatedVestingBindings} from '../../../scripts/export-vesting-bindings';
import {formatVestingAmount, progressPercent, vestingState, vestingTime, type VestingSnapshot} from './model';
import {validateVestingConfig} from './config';
import {loadClaimJournal, saveClaimJournal} from './journal';
import {verifyVestingRuntime} from './gateway';
import {vestingVaultRuntime} from './bindings';
const address = `0x${'1'.repeat(40)}` as const;
afterEach(() => {vi.unstubAllEnvs(); vi.unstubAllGlobals();});
describe('vesting metadata, arithmetic and public boundary', () => {
  it('binds ABI/runtime profiles to actual Foundry artifacts', () => {
    expect(readFileSync(resolve(import.meta.dirname, 'bindings.ts'), 'utf8')).toBe(generatedVestingBindings());
  });
  it('preserves large integers and exact decimals without Number conversion', () => {
    expect(formatVestingAmount(123456789012345678901234567890123456789n, 18)).toBe('123456789012345678901.234567890123456789');
    expect(formatVestingAmount(1000001n, 6)).toBe('1.000001'); expect(formatVestingAmount(9n, 0)).toBe('9');
    expect(() => formatVestingAmount(1n, -1)).toThrow(); expect(() => formatVestingAmount(-1n, 18)).toThrow();
  });
  const s = {funded: true, allocation: 10n, released: 0n, vested: 3n, releasable: 3n, timestamp: 30n, start: 10n, cliff: 20n, end: 100n} as VestingSnapshot;
  it('labels before cliff, partial/full/claimed and expired-unfunded distinctly', () => {
    expect(vestingState({...s, timestamp: 19n})).toMatch(/Chưa tới mốc cliff/);
    expect(vestingState(s)).toMatch(/một phần/); expect(vestingState({...s, timestamp: 100n})).toMatch(/vested toàn bộ/);
    expect(vestingState({...s, released: 10n, releasable: 0n})).toMatch(/claim toàn bộ/);
    expect(vestingState({...s, funded: false, timestamp: 100n})).toMatch(/hết cửa sổ/);
    expect(progressPercent(s)).toBe('30.00'); expect(vestingTime(2n ** 64n)).toContain('Unix seconds');
  });
  it.each(['portfolio-public', '', 'broken'])('rejects gateway config in %s before RPC/wallet access', mode => {
    vi.stubEnv('VITE_APP_PRESENTATION', mode);
    expect(() => validateVestingConfig({chainId: 31337, rpcUrl: 'http://127.0.0.1:8545/', vault: address})).toThrow();
  });
  it.each(['https://rpc.example/', 'http://evil.invalid/', 'http://user:secret@127.0.0.1/', 'http://127.0.0.1/?key=x'])('rejects nonlocal/credentialed/ambiguous RPC %s', rpcUrl => {
    vi.stubEnv('VITE_APP_PRESENTATION', 'full-dapp'); expect(() => validateVestingConfig({chainId: 31337, rpcUrl, vault: address})).toThrow();
  });
  it('rejects missing or wrong runtime code instead of trusting matching getter names', () => {
    expect(() => verifyVestingRuntime(undefined, vestingVaultRuntime)).toThrow();
    expect(() => verifyVestingRuntime(`0x${'11'.repeat(vestingVaultRuntime.bytes)}`, vestingVaultRuntime)).toThrow(/khớp/);
  });
  it('rejects inconsistent patched immutable sites even when masking would produce the same template', () => {
    const artifact = JSON.parse(readFileSync(resolve(import.meta.dirname, '../../../../contracts/out/ProjectVestingVault.sol/ProjectVestingVault.json'), 'utf8'));
    const range = vestingVaultRuntime.groups.find(x => x.length > 1)![0];
    const raw = artifact.deployedBytecode.object as string;
    const tampered = raw.slice(0, 2 + range.start * 2) + '1'.repeat(64) + raw.slice(2 + (range.start + range.length) * 2);
    expect(() => verifyVestingRuntime(tampered as `0x${string}`, vestingVaultRuntime)).toThrow(/immutable references/);
    expect(() => verifyVestingRuntime(raw as `0x${string}`, vestingVaultRuntime, [`0x${'1'.repeat(64)}`])).toThrow(/getters/);
  });
  it('persists unresolved sender/hash independently of the currently selected wallet', () => {
    const values = new Map<string, string>(); vi.stubGlobal('sessionStorage', {getItem: (k: string) => values.get(k) ?? null, setItem: (k: string,v: string) => values.set(k,v), removeItem: (k: string) => values.delete(k)});
    const c = {chainId: 31337 as const, rpcUrl: 'http://127.0.0.1:8545/', vault: address};
    const pending = {sender: address, phase: 'pending' as const, hash: `0x${'2'.repeat(64)}` as const};
    saveClaimJournal(c, pending); expect(loadClaimJournal(c)).toEqual(pending); saveClaimJournal(c); expect(loadClaimJournal(c)).toBeUndefined();
  });
});
