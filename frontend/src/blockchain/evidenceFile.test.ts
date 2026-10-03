import {readFileSync} from 'node:fs';
import {describe, expect, it} from 'vitest';
import {keccak256, toBytes} from 'viem';
import {MAX_EVIDENCE_FILE_BYTES, prepareEvidenceFile} from './evidenceFile';

describe('evidence file byte commitment', () => {
  it('matches the pinned Project B report without changing its trailing newline', () => {
    const bytes = readFileSync(new URL('../../../docs/evidence/phase2-sepolia-b/milestone-0-report-v1.md', import.meta.url));
    const report = prepareEvidenceFile('milestone-0-report-v1.md', bytes);
    expect(report.byteLength).toBe(1416);
    expect(report.hash).toBe('0xc1c08f19dbad87d8524bf301587bc4edea94bbc07a62628be143c4370df8e34f');
    expect(report.preview.endsWith('\n')).toBe(true);
    expect(prepareEvidenceFile('edited.md', toBytes(report.preview.trimEnd())).hash).not.toBe(report.hash);
  });

  it('hashes original BOM/CRLF bytes instead of normalized display text', () => {
    const bytes = toBytes('\uFEFFReport\r\n');
    const report = prepareEvidenceFile('report.md', bytes);
    expect(report.hash).toBe(keccak256(bytes));
    expect(report.hash).not.toBe(keccak256(toBytes('Report\n')));
    expect(report.preview).toBe('\uFEFFReport\r\n');
  });

  it('rejects empty, oversized and invalid UTF-8 files', () => {
    expect(() => prepareEvidenceFile('empty', new Uint8Array())).toThrow();
    expect(() => prepareEvidenceFile('large', new Uint8Array(MAX_EVIDENCE_FILE_BYTES + 1))).toThrow();
    expect(() => prepareEvidenceFile('invalid', new Uint8Array([0xff]))).toThrow('UTF-8');
  });
});
