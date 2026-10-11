// @vitest-environment happy-dom
import React, {act} from 'react';
import {createRoot, type Root} from 'react-dom/client';
import {afterEach, beforeEach, expect, it, vi} from 'vitest';
import {PublicMetadataUpload} from './PublicMetadataUpload';
import {prepareProjectMetadata} from '../../blockchain/registry';
const mocks=vi.hoisted(()=>({endpoint:undefined as string|undefined,upload:vi.fn(),verify:vi.fn()}));
vi.mock('../../blockchain/publicPinning',()=>({configuredPinningUrl:()=>mocks.endpoint,uploadPublicMetadata:mocks.upload,verifyPublicPin:mocks.verify}));
let root:Root;
const metadata={version:1 as const,title:'Project title',description:'Project description',milestones:[{criteria:'Canonical criterion'}]};
const onVerified=vi.fn(),manual=vi.fn();
beforeEach(()=>{Object.assign(globalThis,{IS_REACT_ACT_ENVIRONMENT:true});document.body.innerHTML='<div id="root"></div>';root=createRoot(document.getElementById('root')!);vi.clearAllMocks();mocks.endpoint=undefined;});
afterEach(async()=>{await act(async()=>root.unmount());});
async function render(){await act(async()=>root.render(<PublicMetadataUpload metadata={()=>metadata} onVerified={onVerified} disabled={false} onManualFallback={manual}/>));}
async function click(text:string){await act(async()=>[...document.querySelectorAll('button')].find(node=>node.textContent===text)!.click());}
async function token(){const input=document.querySelector('input')!;await act(async()=>{Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value')!.set!.call(input,'access-code');input.dispatchEvent(new Event('input',{bubbles:true}));});}
it('honestly explains unconfigured storage and exposes the manual fallback without technical jargon',async()=>{
 await render();expect(document.body.textContent).toContain('TrustLaunch chưa thể tự động lưu thông tin dự án.');
 expect(document.body.textContent).not.toMatch(/metadata|URI|IPFS|pinning|gateway/);await click('Mở tùy chọn nâng cao');expect(manual).toHaveBeenCalledOnce();expect(mocks.upload).not.toHaveBeenCalled();expect(onVerified).not.toHaveBeenCalled();
});
it('uploads the same canonical bytes and publishes URI only after verification',async()=>{
 mocks.endpoint='https://example.com/v1/pins';const prepared=prepareProjectMetadata(metadata),pin={uri:'ipfs://test-cid',hash:prepared.hash,size:prepared.bytes.length,fileId:'file-id'};mocks.upload.mockResolvedValue(pin);mocks.verify.mockResolvedValue(undefined);
 await render();await token();await click('Lưu và kiểm tra thông tin');
 expect(mocks.upload).toHaveBeenCalledWith(mocks.endpoint,'access-code',prepared.bytes);expect(mocks.verify).toHaveBeenCalledWith(pin);expect(onVerified).toHaveBeenCalledWith(pin.uri);expect(document.querySelector('input')!.value).toBe('');
 expect(document.querySelector('details')!.open).toBe(false);expect(document.querySelector('details')!.textContent).toContain(pin.hash);await click('Kiểm tra lại thông tin đã lưu');expect(mocks.verify).toHaveBeenCalledTimes(2);
});
it('keeps failed readback fail closed, preserves CID and puts raw errors under disclosure',async()=>{
 mocks.endpoint='https://example.com/v1/pins';const prepared=prepareProjectMetadata(metadata),pin={uri:'ipfs://test-cid',hash:prepared.hash,size:prepared.bytes.length,fileId:'file-id'};mocks.upload.mockResolvedValue(pin);mocks.verify.mockRejectedValue(new Error('Gateway RPC HTTP 503'));
 await render();await token();await click('Lưu và kiểm tra thông tin');expect(onVerified).not.toHaveBeenCalled();expect(document.querySelector('[role="status"]')!.textContent).not.toContain('HTTP 503');
 const details=[...document.querySelectorAll('details')].find(node=>node.textContent?.includes('HTTP 503'))!;expect(details.open).toBe(false);expect(document.body.textContent).toContain(pin.uri);
});
it('retains the existing disabled upload guard',async()=>{
 mocks.endpoint='https://example.com/v1/pins';await act(async()=>root.render(<PublicMetadataUpload metadata={()=>metadata} onVerified={onVerified} disabled onManualFallback={manual}/>));await token();
 expect(document.querySelector<HTMLButtonElement>('button')!.disabled).toBe(true);expect(mocks.upload).not.toHaveBeenCalled();
});
