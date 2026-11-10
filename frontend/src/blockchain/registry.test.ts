import {readFileSync} from 'node:fs';
import {ContractFunctionRevertedError, decodeEventLog, encodeAbiParameters, encodeErrorResult, encodeEventTopics, toBytes} from 'viem';
import {describe, expect, it, vi} from 'vitest';
import {buildRegistryCreateInput, DeadlineSpacingError, deadlineSpacingMessage, decodeDeadlineSpacingError, fetchVerifiedProjectMetadata, findDeadlineSpacingIssue, minimumNextMilestoneDeadline, prepareProjectMetadata, projectIdFor, projectRegistryAbi, verifyProjectMetadata} from './registry';
import {TransactionFlowError} from './transactions';

describe('Phase 2 registry identity and metadata', () => {
  const creator = `0x${'1'.repeat(40)}` as const;

  it('matches the Solidity creator-and-slug identifier', () => {
    const slug = 'research-alpha';
    const slugHash = `0x${'0'.repeat(64)}` as const;
    expect(projectIdFor(creator, slug)).not.toBe(slugHash);
    expect(projectIdFor(creator, slug)).toBe(projectIdFor(creator.toUpperCase().replace('0X', '0x') as typeof creator, slug));
    expect(projectIdFor(creator, slug)).not.toBe(projectIdFor(`0x${'2'.repeat(40)}`, slug));
    expect(() => projectIdFor(creator, 'Research Alpha')).toThrow();
    expect(() => projectIdFor(creator, 'a--b')).toThrow();
  });

  it('hashes exact uploaded bytes and rejects changed content', () => {
    const metadata = {version: 1 as const, title: 'Research', description: 'A test', milestones: [{criteria: 'Deliver report'}]};
    const prepared = prepareProjectMetadata(metadata);
    expect(verifyProjectMetadata(prepared.bytes, prepared.hash)).toEqual(metadata);
    expect(() => verifyProjectMetadata(toBytes(JSON.stringify({...metadata, title: 'Other'})), prepared.hash)).toThrow(/hash/);
    expect(prepared.criteriaHashes).toHaveLength(1);
  });

  it('accepts localhost metadata only in explicit local mode', async () => {
    const metadata = {version: 1 as const, title: 'Local', description: 'Anvil', milestones: [{criteria: 'Report'}]};
    const prepared = prepareProjectMetadata(metadata);
    await expect(fetchVerifiedProjectMetadata('http://127.0.0.1:3002/local-metadata/project.json', prepared.hash)).rejects.toThrow(/HTTP local/);
    const originalFetch = globalThis.fetch;
    globalThis.fetch = async () => new Response(new Blob([new Uint8Array(prepared.bytes)]), {status: 200});
    try {
      await expect(fetchVerifiedProjectMetadata('http://127.0.0.1:3002/local-metadata/project.json', prepared.hash, true)).resolves.toMatchObject({metadata});
      await expect(fetchVerifiedProjectMetadata('http://example.com/project.json', prepared.hash, true)).rejects.toThrow(/HTTP local/);
      for (const uri of ['https://localhost/project.json', 'https://127.0.0.1/project.json',
        'https://127.1/project.json', 'https://192.168.1.5/project.json', 'https://[::1]/project.json',
        'https://[::ffff:127.0.0.1]/project.json', 'https://files.local/project.json']) {
        await expect(fetchVerifiedProjectMetadata(uri, prepared.hash)).rejects.toThrow(/localhost hoặc mạng riêng/);
      }
      await expect(fetchVerifiedProjectMetadata('https://user:password@example.com/project.json', prepared.hash))
        .rejects.toThrow(/HTTPS hoặc IPFS/);
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it('retries IPFS retrieval on a second gateway, but rejects a response with the wrong hash', async () => {
    const metadata = {version: 1 as const, title: 'Pinned', description: 'Sepolia', milestones: [{criteria: 'Report'}]};
    const prepared = prepareProjectMetadata(metadata);
    const cid = `b${'a'.repeat(58)}`;
    const originalFetch = globalThis.fetch;
    const calls: string[] = [];
    globalThis.fetch = async input => {
      calls.push(String(input));
      if (calls.length === 1) return new Response('Unavailable', {status: 503});
      return new Response(new Blob([new Uint8Array(prepared.bytes)]), {status: 200});
    };
    try {
      await expect(fetchVerifiedProjectMetadata(`ipfs://${cid}`, prepared.hash)).resolves.toMatchObject({metadata});
      expect(calls).toEqual([`https://gateway.pinata.cloud/ipfs/${cid}`, `https://ipfs.filebase.io/ipfs/${cid}`]);
      calls.length = 0;
      globalThis.fetch = async input => {
        calls.push(String(input));
        return new Response('Changed bytes', {status: 200});
      };
      await expect(fetchVerifiedProjectMetadata(`ipfs://${cid}`, prepared.hash)).rejects.toThrow(/hash/);
      expect(calls).toEqual([`https://gateway.pinata.cloud/ipfs/${cid}`]);
      await expect(fetchVerifiedProjectMetadata('ipfs://not-a-cid/path', prepared.hash)).rejects.toThrow(/CID/);
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it('falls back when a stalled gateway times out without bypassing byte verification', async () => {
    const metadata = {version: 1 as const, title: 'Pinned', description: 'Timeout fallback', milestones: [{criteria: 'Report'}]};
    const prepared = prepareProjectMetadata(metadata);
    const controller = new AbortController();
    const timeout = vi.spyOn(AbortSignal, 'timeout').mockReturnValue(controller.signal);
    const originalFetch = globalThis.fetch;
    let calls = 0;
    globalThis.fetch = async (_input, init) => {
      calls++;
      if (calls === 1) return new Promise((_resolve, reject) => {
        init!.signal!.addEventListener('abort', () => reject(new DOMException('Timed out', 'TimeoutError')), {once: true});
      });
      return new Response(new Blob([new Uint8Array(prepared.bytes)]), {status: 200});
    };
    try {
      const pending = fetchVerifiedProjectMetadata(`ipfs://b${'a'.repeat(58)}`, prepared.hash);
      controller.abort();
      await expect(pending).resolves.toMatchObject({metadata});
      expect(calls).toBe(2);
      expect(timeout).toHaveBeenCalledWith(8000);
    } finally {globalThis.fetch = originalFetch; timeout.mockRestore();}
  });

  it('uses the exact two frozen Sepolia fixture bytes in the frontend metadata gate', async () => {
    const originalFetch = globalThis.fetch;
    try {
      for (const [name, expectedHash] of [
        ['project-a-v1.json', '0x66fd9e5920dfc3dd1b7e74e2926f68b7499cc002ba9fcaf90dcf3be2f20f3080'],
        ['project-b-v1.json', '0xf80f1d763481f59bbc1b3006a8d45339b20e14cb3f1ee2d61950d4872dad6cdd'],
      ] as const) {
        const bytes = new Uint8Array(readFileSync(new URL(`../../../docs/metadata/phase2-sepolia/${name}`, import.meta.url)));
        const parsed = JSON.parse(new TextDecoder().decode(bytes));
        const prepared = prepareProjectMetadata(parsed);
        expect(prepared.hash).toBe(expectedHash);
        expect(prepared.bytes).toEqual(bytes);
        globalThis.fetch = async () => new Response(new Blob([bytes]), {status: 200});
        await expect(fetchVerifiedProjectMetadata(`ipfs://b${'a'.repeat(58)}`, prepared.hash))
          .resolves.toMatchObject({metadata: parsed});
      }
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it('checks escrow constructor bounds before asking the wallet to create a project', () => {
    const metadata = {version: 1 as const, title: 'Research', description: 'A test', milestones: [{criteria: 'Deliver report'}, {criteria: 'Publish data'}]};
    const terms = {
      slug: 'research-alpha', reviewer: `0x${'2'.repeat(40)}` as const,
      fundingGoal: 1_000_000_000n, fundingDeadline: 200n, reviewPeriod: 10n, retryPeriod: 20n,
      milestones: [{allocation: 400_000_000n, submissionDeadline: 300n}, {allocation: 600_000_000n, submissionDeadline: 400n}],
    };
    const input = buildRegistryCreateInput(creator, terms, metadata, 'ipfs://metadata', 100n);
    expect(input.metadataHash).toBe(prepareProjectMetadata(metadata).hash);
    expect(input.milestones.map(item => item.criteriaHash)).toEqual(prepareProjectMetadata(metadata).criteriaHashes);
    expect(() => buildRegistryCreateInput(creator, {...terms, fundingDeadline: 100n}, metadata, 'ipfs://metadata', 100n)).toThrow(/thời hạn/);
    expect(() => buildRegistryCreateInput(creator, {...terms, milestones: [{...terms.milestones[0], allocation: 500_000_000n}, terms.milestones[1]]}, metadata, 'ipfs://metadata', 100n)).toThrow(/Tổng allocation/);
    expect(() => buildRegistryCreateInput(creator, {...terms, milestones: [terms.milestones[0], {...terms.milestones[1], submissionDeadline: 300n}]}, metadata, 'ipfs://metadata', 100n)).toThrow(/Milestone 1/);
  });

  it('decodes canonical indexed ProjectCreated fields', () => {
    const projectId = projectIdFor(creator, 'research-alpha');
    const escrow = `0x${'3'.repeat(40)}` as const;
    const metadataHash = `0x${'4'.repeat(64)}` as const;
    const slugHash = `0x${'5'.repeat(64)}` as const;
    const topics = encodeEventTopics({abi: projectRegistryAbi, eventName: 'ProjectCreated', args: {projectId, creator, escrow}});
    const data = encodeAbiParameters([{type: 'bytes32'}, {type: 'bytes32'}, {type: 'string'}], [slugHash, metadataHash, 'ipfs://metadata']);
    expect(decodeEventLog({abi: projectRegistryAbi, topics: topics as [`0x${string}`, ...`0x${string}`[]], data})).toMatchObject({
      eventName: 'ProjectCreated', args: {projectId, creator, escrow, metadataHash, metadataURI: 'ipfs://metadata'},
    });
  });
});

describe('Milestone deadline spacing (mirrors MilestoneEscrow constructor)', () => {
  const creator = `0x${'1'.repeat(40)}` as const;
  const metadata = {version: 1 as const, title: 'Research', description: 'A test', milestones: [{criteria: 'Deliver report'}, {criteria: 'Publish data'}]};
  // Periods come from the terms, not from a fixed 144h policy: 2*10 + 20 + 1 = 41 seconds.
  const terms = {
    slug: 'research-alpha', reviewer: `0x${'2'.repeat(40)}` as const,
    fundingGoal: 1_000_000_000n, fundingDeadline: 200n, reviewPeriod: 10n, retryPeriod: 20n,
    milestones: [{allocation: 400_000_000n, submissionDeadline: 300n}, {allocation: 600_000_000n, submissionDeadline: 341n}],
  };
  const withSecondDeadline = (submissionDeadline: bigint) => ({...terms, milestones: [terms.milestones[0], {...terms.milestones[1], submissionDeadline}]});

  it('accepts a schedule exactly at the minimum spacing', () => {
    expect(minimumNextMilestoneDeadline(300n, 10n, 20n)).toBe(341n);
    expect(findDeadlineSpacingIssue([300n, 341n], 10n, 20n)).toBeUndefined();
    expect(buildRegistryCreateInput(creator, withSecondDeadline(341n), metadata, 'ipfs://metadata', 100n).milestones[1].submissionDeadline).toBe(341n);
    // Phase 3 Coordinator policy: 48h review and retry give 144h + 1s.
    expect(minimumNextMilestoneDeadline(0n, 172_800n, 172_800n)).toBe(518_401n);
  });

  it('rejects one second below the minimum before any transaction, with required and actual values', () => {
    expect(findDeadlineSpacingIssue([300n, 340n], 10n, 20n)).toEqual({index: 1, required: 341n, actual: 340n});
    let thrown: unknown;
    try { buildRegistryCreateInput(creator, withSecondDeadline(340n), metadata, 'ipfs://metadata', 100n); } catch (cause) { thrown = cause; }
    expect(thrown).toBeInstanceOf(DeadlineSpacingError);
    expect((thrown as DeadlineSpacingError).issue).toEqual({index: 1, required: 341n, actual: 340n});
    expect((thrown as Error).message).toBe(deadlineSpacingMessage({index: 1, required: 341n, actual: 340n}));
    expect((thrown as Error).message).toMatch(/Cột mốc 2 có hạn nộp quá sát cột mốc 1: cần ít nhất 341 .*hiện là 340, thiếu 1 giây.*Chưa gửi giao dịch/);
    // Periods are read from the terms: a longer retry period moves the minimum.
    expect(() => buildRegistryCreateInput(creator, {...withSecondDeadline(341n), retryPeriod: 21n}, metadata, 'ipfs://metadata', 100n)).toThrow(/cần ít nhất 342/);
  });

  it('decodes DeadlineSpacingTooShort from a simulation revert chain and from raw revert data', () => {
    const data = encodeErrorResult({abi: projectRegistryAbi, errorName: 'DeadlineSpacingTooShort', args: [1n, 341n, 340n]});
    const reverted = new ContractFunctionRevertedError({abi: projectRegistryAbi, data, functionName: 'createProject'});
    expect(decodeDeadlineSpacingError(new TransactionFlowError('simulation_failed', reverted))).toEqual({index: 1, required: 341n, actual: 340n});
    expect(decodeDeadlineSpacingError(new Error('RPC error', {cause: {data}}))).toEqual({index: 1, required: 341n, actual: 340n});
    expect(decodeDeadlineSpacingError(new DeadlineSpacingError({index: 2, required: 9n, actual: 8n}))).toEqual({index: 2, required: 9n, actual: 8n});
    const other = encodeErrorResult({abi: projectRegistryAbi, errorName: 'DuplicateProject', args: [`0x${'a'.repeat(64)}`]});
    expect(decodeDeadlineSpacingError(new Error('RPC error', {cause: {data: other}}))).toBeUndefined();
    expect(decodeDeadlineSpacingError(new Error('plain'))).toBeUndefined();
  });
});
