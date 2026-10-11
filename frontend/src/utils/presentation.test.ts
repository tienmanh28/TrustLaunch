// @vitest-environment happy-dom
import {afterEach, expect, it, vi} from 'vitest';
import {writeClipboard} from './clipboard';
import {resourceLink} from './resourceLink';
import {ipfsGateways} from './ipfs';
import {registryProjectHref} from '../features/registry/registryProjectHref';
afterEach(() => vi.unstubAllGlobals());
it('keeps Registry bytes32 IDs separate from demo slugs and preserves legacy source', () => {
  const id = '0x' + 'a'.repeat(64);
  expect(registryProjectHref(id)).toBe(`/sepolia/projects/${id}`);
  expect(registryProjectHref(id, true)).toBe(`/sepolia/projects/${id}?registry=legacy`);
  for (const bad of ['opentrace', '', '0x1234', '0x' + 'g'.repeat(64), id + '/x']) expect(registryProjectHref(bad)).toBeUndefined();
});
it('resolves IPFS resources through the product gateway without altering canonical input', () => {
  const uri = 'ipfs://bafkreigvgljeyqhy6exxzugt3j6b6akdxl2zwwvhsbj6zbk5nhy6zdlw7i';
  expect(resourceLink(uri)).toBe(`${ipfsGateways()[0]}${uri.slice(7)}`);
  expect(resourceLink(uri + '/report.txt')).toBe(`${ipfsGateways()[0]}${uri.slice(7)}/report.txt`);
  expect(resourceLink('https://example.org/report?q=1')).toBe('https://example.org/report?q=1');
  for (const bad of ['', 'ipfs://', 'ipfs://b' + 'a'.repeat(58), 'javascript:alert(1)', 'https://u:p@example.org', uri + '/../x', 'http://example.org']) expect(resourceLink(bad)).toBeUndefined();
});
it('copies the full value using Clipboard API', async () => {
  const copy = vi.fn().mockResolvedValue(undefined);
  vi.stubGlobal('navigator', {clipboard: {writeText: copy}});
  const value = '0x' + 'b'.repeat(64);
  await writeClipboard(value); expect(copy).toHaveBeenCalledWith(value);
});
it('uses and cleans up the fallback when Clipboard API is absent', async () => {
  vi.stubGlobal('navigator', {});
  const button = document.createElement('button'); document.body.append(button); button.focus();
  const copy = vi.fn(() => {expect(document.querySelector('textarea')?.value).toBe('full underlying value'); return true;});
  Object.defineProperty(document, 'execCommand', {configurable: true, value: copy});
  try {await writeClipboard('full underlying value'); expect(copy).toHaveBeenCalledWith('copy');expect(document.querySelector('textarea')).toBeNull();expect(document.activeElement).toBe(button);}
  finally {button.remove(); delete (document as unknown as {execCommand?: unknown}).execCommand;}
});
it('rejects failed copying so the UI can show a visible error', async () => {
  vi.stubGlobal('navigator', {});
  await expect(writeClipboard('full')).rejects.toThrow('Clipboard unavailable');
  expect(document.querySelector('textarea')).toBeNull();
});
