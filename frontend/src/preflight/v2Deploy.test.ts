// @vitest-environment node
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {decodeFunctionData, encodeAbiParameters, getAddress, keccak256, toBytes, type Hex} from 'viem';
import {describe, expect, it} from 'vitest';
import {bytecodePins, loadArtifacts, loadChain, loadDemo, parseArgs, rawCid, requirePins} from '../../scripts/v2-common';
import {FINISHED, plan, refuseFinished, startV2Deploy} from '../../scripts/v2-deploy';
import {maskImmutables} from '../../scripts/v2-verify-source';
import {acceptsWallet, boundary, contentDigest, ESTIMATED_GAS, fees, FORK_WALLET, METAMASK, PORT, projectInput, REQUIRED_STEPS, resolveMode, sameTransaction, scaleGas, STEPS, type PlanContext, type WalletTransaction} from './v2Deploy';

const {chain} = loadChain('11155111'), artifacts = loadArtifacts(), {demo} = loadDemo();
const address = (n: number) => getAddress(`0x${n.toString(16).padStart(40, '0')}`);
const context: PlanContext = {chain, artifacts, demo, timestamp: 1_800_001_234, observed: {totalContributed: '0'}, values: {helper: address(1), registry: address(2), coordinator: address(3), staking: address(4), nft: address(5), escrow: address(6),
  projectId: `0x${'11'.repeat(32)}`, proposalId: `0x${'22'.repeat(32)}`, reviewId: `0x${'33'.repeat(32)}`, tokenId: '7'}};

describe('mode, wallet and HTTP boundary', () => {
  it('is a rehearsal unless V2_DEPLOY_LIVE is exactly 1', () => {
    expect(resolveMode({}, false)).toBe('FORK'); expect(resolveMode({V2_DEPLOY_LIVE: ''}, true)).toBe('FORK'); expect(resolveMode({V2_DEPLOY_LIVE: '1'}, false)).toBe('LIVE');
    for (const v of ['true', '0', 'yes', ' 1']) expect(() => resolveMode({V2_DEPLOY_LIVE: v}, false)).toThrow();
    expect(() => resolveMode({V2_DEPLOY_LIVE: '1'}, true)).toThrow();
  });
  it('keeps the live desk shut for the finished Sepolia deployment, whatever the option, and says why', async () => {
    const live = {V2_DEPLOY_LIVE: '1'}, base = ['--chain', '11155111'];
    for (const extra of [[], ['--reconcile'], ['--recheck'], ['--release', '3', '--i-checked-wallet-activity']]) await expect(startV2Deploy([...base, ...extra], live)).rejects.toThrow(/đã ký xong[\s\S]*R4-1/);
    expect(() => refuseFinished(plan([...base, '--check'], live))).not.toThrow(); expect(() => refuseFinished(plan(base, {}))).not.toThrow();
    const manifest = JSON.parse(readFileSync(resolve('../contracts/deployments/11155111/v2.json'), 'utf8')); expect(FINISHED[11155111]).toBe(manifest.contracts.v2CoreDeployment.address);
  });
  it('refuses rehearsal options in live mode, remote fork RPCs, and release without the wallet check', () => {
    const live = {V2_DEPLOY_LIVE: '1'}, base = ['--chain', '11155111'];
    for (const extra of [['--port', '5000'], ['--state', '/tmp/x'], ['--fork-rpc', 'http://127.0.0.1:1,http://127.0.0.1:2']]) expect(() => plan([...base, ...extra], live)).toThrow(/chỉ dùng cho diễn tập/);
    expect(() => plan([...base, '--state', 'x', '--fork-rpc', 'https://example.org,http://127.0.0.1:2'], {})).toThrow();
    expect(() => plan([...base, '--release', '3'], live)).toThrow(/i-checked/);
    expect(plan([...base, '--release', '3', '--i-checked-wallet-activity'], live)).toMatchObject({mode: 'LIVE', release: 3, port: PORT});
    expect(() => plan(['--chain', '1'], {})).toThrow(); expect(() => plan([], {})).toThrow();
    expect(() => parseArgs(['--x'], [], [])).toThrow(); expect(() => parseArgs(['--a', '--b'], ['b'], ['a'])).toThrow();
  });
  it('accepts MetaMask only live, and only the rehearsal wallet on a fork', () => {
    const wallet = (rdns: string, isMetaMask?: boolean) => ({info: {rdns}, provider: {isMetaMask, request: async () => null}});
    expect(acceptsWallet('LIVE', wallet(METAMASK, true))).toBe(true); expect(acceptsWallet('FORK', wallet(FORK_WALLET))).toBe(true);
    for (const w of [wallet(METAMASK), wallet('com.other', true), wallet(FORK_WALLET), undefined, {info: {rdns: METAMASK}}]) expect(acceptsWallet('LIVE', w)).toBe(false);
    for (const w of [wallet(METAMASK, true), wallet(FORK_WALLET, true)]) expect(acceptsWallet('FORK', w)).toBe(false);
  });
  it('serves only its own page on 127.0.0.1', () => {
    const host = `127.0.0.1:${PORT}`, origin = `http://${host}`, post = {method: 'POST', host, origin, path: '/api/arm', contentType: 'application/json'};
    boundary('LIVE', PORT, post); boundary('LIVE', PORT, {method: 'GET', host, path: '/'});
    for (const change of [{host: `localhost:${PORT}`}, {origin: 'https://evil.example'}, {origin: undefined}, {site: 'cross-site'}, {contentType: 'text/plain'}, {path: '/api/fork-wallet'}, {method: 'PUT'}, {path: '/etc/passwd'}])
      expect(() => boundary('LIVE', PORT, {...post, ...change})).toThrow();
    boundary('FORK', PORT, {...post, path: '/api/fork-wallet'});
    for (const path of ['/', '/client.js']) expect(() => boundary('LIVE', PORT, {method: 'GET', host, path, origin: 'https://evil.example'})).toThrow(/127\.0\.0\.1/); // a foreign Origin is refused on reads too
  });
});

describe('plan', () => {
  it('has 18 required signatures and 2 optional ones, in the reviewed order and wallet', () => {
    expect(REQUIRED_STEPS).toBe(18);
    expect(STEPS.map(s => `${s.role[0]}:${s.id}`)).toEqual(['d:deploy-core', 'd:deploy-nft', 'c:create-project', 'c:approve-budget', 'c:register-project', 'd:faucet-contributor', 'd:approve-contribution', 'd:contribute', 'd:activate-project',
      'r:faucet-reviewer', 'r:approve-stake', 'r:stake', 'c:submit-evidence', 'c:propose-review', 'r:accept-review', 'r:record-decision', 'd:finalize-milestone', 'd:issue-credential', 'c:withdraw-funds', 'r:claim-rewards']);
    expect(STEPS.every(s => ESTIMATED_GAS[s.id] > 0)).toBe(true);
  });
  it('encodes exactly the function and arguments shown to the signer', () => {
    for (const s of STEPS) {
      const built = s.build(context);
      if (s.fn === 'constructor') {
        const code = artifacts[s.contract].bytecode, arg = s.id === 'deploy-core' ? chain.fundingToken : address(3);
        expect(built.to).toBeNull(); expect(built.data).toBe(code + encodeAbiParameters([{type: 'address'}], [arg as Hex]).slice(2)); expect(built.args[0][1]).toBe(getAddress(arg)); continue;
      }
      const decoded = decodeFunctionData({abi: artifacts[s.contract].abi, data: built.data});
      expect(decoded.functionName).toBe(s.fn);
      if (s.id !== 'create-project') expect((decoded.args ?? []).map(String)).toEqual(built.args.map(([, v]) => v));
    }
  });
  it('gives the demo project a week of activation window before its only deadline', () => {
    const p = projectInput(context);
    expect(p.milestones).toHaveLength(1); expect(p.milestones[0].allocation).toBe(p.fundingGoal); expect(p.reviewer).toBe(address(3));
    expect(p.milestones[0].submissionDeadline - p.fundingDeadline).toBeGreaterThan(7n * 86_400n);
    expect(projectInput({...context, timestamp: context.timestamp + 600})).toEqual(p); // hourly rounding keeps the reviewed calldata stable
  });
  it('stops when an earlier value is missing', () => expect(() => STEPS[1].build({...context, values: {}})).toThrow(/coordinator/));
  it('never guesses the contribution amount', () => expect(() => STEPS[7].build({...context, observed: undefined})).toThrow(/số vốn đã góp/));
  it('matches the pinned bytecode, and a changed byte is refused', () => {
    expect(() => requirePins(artifacts)).not.toThrow();
    expect(() => requirePins({...artifacts, ReviewCoordinator: {...artifacts.ReviewCoordinator, bytecode: `${artifacts.ReviewCoordinator.bytecode}00`}})).toThrow(/ReviewCoordinator/);
    expect(bytecodePins(artifacts).V2CoreDeployment.initcodeBytes).toBeLessThan(49_152 - 32);
  });
  it('commits to the demo files by hash and CID', () => {
    const evidence = new Uint8Array(readFileSync(resolve(import.meta.dirname, '../../../contracts/deployments/demo-v2/pin/evidence.md')));
    expect(demo.evidenceHash).toBe(keccak256(evidence)); expect(demo.evidenceURI).toBe(`ipfs://${rawCid(evidence)}`);
    expect(rawCid(toBytes('hello world'))).toBe('bafkreifzjut3te2nhyekklss27nh3k72ysco7y32koao5eei66wof36n5e'); // computed separately with Python hashlib and base64
  });
});

describe('fees and transactions', () => {
  it('takes the highest tip, doubles the base fee and enforces the cap', () => {
    expect(fees(1000n, [5n, 7n], {...chain.limits, minTipWei: '3', maxFeePerGasWei: '2007'})).toEqual({maxPriorityFeePerGas: 7n, maxFeePerGas: 2007n});
    expect(() => fees(1000n, [5n, 7n], {...chain.limits, minTipWei: '3', maxFeePerGasWei: '2006'})).toThrow(/vượt trần/);
    expect(fees(0n, [0n, 0n], chain.limits).maxPriorityFeePerGas).toBe(100_000_000n);
    expect(scaleGas(63_293_232n, [13n, 10n])).toBe(82_281_202n);
  });
  it('recognises the reviewed transaction and names any difference', () => {
    const sent: WalletTransaction = {type: '0x2', chainId: '0xaa36a7', from: address(1), to: address(2), nonce: '0x1', gas: '0x1', maxFeePerGas: '0x1', maxPriorityFeePerGas: '0x1', value: '0x0', data: '0xabcd'};
    const mined = {from: address(1).toLowerCase(), to: address(2).toLowerCase(), input: '0xABCD', value: '0x0', chainId: '0xaa36a7'};
    expect(sameTransaction(sent, mined)).toBeNull();
    for (const change of [{from: address(9)}, {to: address(9)}, {to: null}, {input: '0xabce'}, {value: '0x1'}, {value: undefined}, {chainId: '0x1'}]) expect(sameTransaction(sent, {...mined, ...change})).toBeTruthy();
    expect(contentDigest(address(1), null, '0x')).not.toBe(contentDigest(address(1), address(2), '0x'));
  });
  it('masks only the immutable bytes when comparing code', () => {
    const refs = {1: [{start: 1, length: 2}]};
    expect(maskImmutables('0xaa1122bb', refs)).toBe(maskImmutables('0xaa3344bb', refs)); expect(maskImmutables('0xaa1122bb', refs)).not.toBe(maskImmutables('0xaa1122bc', refs));
  });
});
