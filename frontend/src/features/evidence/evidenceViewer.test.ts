import {afterEach, expect, it, vi} from 'vitest';
import {keccak256} from 'viem';
import {evidenceBackPath, evidenceCid, evidenceViewerUrl, EVIDENCE_PREVIEW_LIMIT, loadEvidencePreview} from './evidenceViewer';
const uri = 'ipfs://bafkreigvgljeyqhy6exxzugt3j6b6akdxl2zwwvhsbj6zbk5nhy6zdlw7i' + '/evidence.txt';
const load = () => loadEvidencePreview(uri, new AbortController().signal);
afterEach(() => vi.unstubAllGlobals());
it('preserves exact original UTF-8 bytes, BOM, CRLF and hash', async () => {
  const bytes = new TextEncoder().encode('\uFEFF title\r\n<script>alert(1)</script>  \r\n');
  const fetcher = vi.fn().mockResolvedValue(new Response(bytes, {headers: {'content-type': 'text/plain; charset=utf-8'}})); vi.stubGlobal('fetch', fetcher);
  const result = await load(); expect(result.text).toBe('\uFEFF title\r\n<script>alert(1)</script>  \r\n'); expect(result.hash).toBe(keccak256(bytes));
  expect(fetcher).toHaveBeenCalledWith('https://gateway.pinata.cloud/ipfs/'+uri.slice(7), expect.objectContaining({credentials:'omit',referrerPolicy:'no-referrer',signal:expect.any(AbortSignal)}));
});
it('renders JSON without reformatting or rewriting it', async () => {
  const text = '{ "note": "original" }\n'; vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(text,{headers:{'content-type':'application/json'}}))); expect((await load()).text).toBe(text);
});
it('rejects executable URI before any fetch', async () => {
  const fetcher=vi.fn();vi.stubGlobal('fetch',fetcher);await expect(loadEvidencePreview('javascript:alert(1)',new AbortController().signal)).rejects.toThrow('không hợp lệ'); expect(fetcher).not.toHaveBeenCalled();
});
it.each(['text/html','application/pdf','image/png',''])('does not embed unsupported MIME %s', async mime => {
  vi.stubGlobal('fetch',vi.fn().mockResolvedValue(new Response('<script>bad</script>',{headers:{'content-type':mime}}))); await expect(load()).rejects.toThrow('chưa được hỗ trợ');
});
it('handles unavailable gateway',async()=>{vi.stubGlobal('fetch',vi.fn().mockResolvedValue(new Response('',{status:503})));await expect(load()).rejects.toThrow('gateway');});
it('rejects empty evidence',async()=>{vi.stubGlobal('fetch',vi.fn().mockResolvedValue(new Response('',{headers:{'content-type':'text/plain'}})));await expect(load()).rejects.toThrow('chưa trả nội dung');});
it('rejects malformed UTF-8',async()=>{vi.stubGlobal('fetch',vi.fn().mockResolvedValue(new Response(new Uint8Array([0xff]),{headers:{'content-type':'text/plain'}})));await expect(load()).rejects.toThrow('UTF-8');});
it('rejects malformed JSON',async()=>{vi.stubGlobal('fetch',vi.fn().mockResolvedValue(new Response('{bad}',{headers:{'content-type':'application/json'}})));await expect(load()).rejects.toThrow('JSON');});
it('caps streaming bytes without trusting content-length',async()=>{vi.stubGlobal('fetch',vi.fn().mockResolvedValue(new Response(new Uint8Array(EVIDENCE_PREVIEW_LIMIT+1),{headers:{'content-type':'text/plain'}})));await expect(load()).rejects.toThrow('1 MB');});
it('rejects an oversized announced body',async()=>{vi.stubGlobal('fetch',vi.fn().mockResolvedValue(new Response('small',{headers:{'content-type':'text/plain','content-length':String(EVIDENCE_PREVIEW_LIMIT+1)}})));await expect(load()).rejects.toThrow('1 MB');});
it('propagates cancellation to fetch',async()=>{const c=new AbortController();c.abort();vi.stubGlobal('fetch',vi.fn((_url,{signal})=>Promise.reject(signal.reason)));await expect(loadEvidencePreview(uri,c.signal)).rejects.toThrow();});
it('round trips exact URI/hash and context without URL injection',()=>{const hash='0x'+'f'.repeat(64);const url=new URL(evidenceViewerUrl(uri,hash,{projectTitle:'A & B',milestone:'1',back:'/sepolia'}),'https://example.test');expect(url.pathname).toBe('/sepolia/evidence');expect(url.searchParams.get('uri')).toBe(uri);expect(url.searchParams.get('hash')).toBe(hash);expect(url.searchParams.get('projectTitle')).toBe('A & B');});
it('extracts CID separately from unchanged canonical path',()=>{expect(evidenceCid(uri)).toBe('bafkreigvgljeyqhy6exxzugt3j6b6akdxl2zwwvhsbj6zbk5nhy6zdlw7i');expect(evidenceCid('https://gateway.pinata.cloud/ipfs/QmCID/path.txt')).toBeUndefined();expect(evidenceCid('https://example.test/file')).toBeUndefined();});
it('limits back navigation to existing project routes',()=>{expect(evidenceBackPath('/sepolia/projects/0x'+'f'.repeat(64)+'#review')).toContain('#review');expect(evidenceBackPath('//evil.test')).toBe('/sepolia/projects');expect(evidenceBackPath('javascript:alert(1)')).toBe('/sepolia/projects');});
it('retains only the explicit read-only legacy project fallback',()=>{
 const path='/sepolia/projects/0x'+'a'.repeat(64)+'?registry=legacy';
 expect(evidenceBackPath(path)).toBe(path);
 expect(evidenceBackPath(path+'&redirect=https://evil.example')).toBe('/sepolia/projects');
});
