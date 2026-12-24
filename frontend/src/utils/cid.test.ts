import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {describe, expect, it} from 'vitest';
import {rawCid, SINGLE_BLOCK_BYTES} from './cid';
import {validCid} from './ipfs';

const pin = (name: string) => new Uint8Array(readFileSync(resolve(process.cwd(), '../contracts/deployments/demo-v2/pin', name)));

describe('rawCid', () => {
  // The three files the Owner pinned on Pinata on 2026-12-24.
  it.each([
    ['metadata.json', 'bafkreiaq7d4wyaz2xfxisujqxvjysr5xiefy6wr2zncfhcwwogp4j75wqq'],
    ['evidence.md', 'bafkreidxdacr4oh4ys5nj6m7mb4ab3jhlj47ad65erfdf6opurtdktlqci'],
    ['rationale.md', 'bafkreicg3yjx3gjcyywuwfue2uex47gzo6sd5q5itiqa5wrx3sjp3wp5gu'],
  ])('gives %s the CID the pinning service gave it', (name, cid) => {
    expect(rawCid(pin(name))).toBe(cid);
    expect(validCid(cid)).toBe(true);
  });
  it('has no answer for a file that would be split into blocks, or for an empty one', () => {
    expect(rawCid(new Uint8Array(SINGLE_BLOCK_BYTES))).toMatch(/^bafkrei/);
    expect(rawCid(new Uint8Array(SINGLE_BLOCK_BYTES + 1))).toBeUndefined();
    expect(rawCid(new Uint8Array())).toBeUndefined();
  });
});
