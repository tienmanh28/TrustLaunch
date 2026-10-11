// @vitest-environment happy-dom
import {beforeEach,afterEach,expect,it,vi} from 'vitest';
import {CREATE_DRAFT_KEY,clearCreateDraft,loadCreateDraft,saveCreateDraft,type CreateDraft} from './createDraft';
const draft:CreateDraft={version:1,chainId:11155111,registryAddress:'0x1111111111111111111111111111111111111111',fields:{slug:'draft',title:'Draft',description:'Description',reviewer:'',goal:'1.1234567',fundingDeadline:'1',reviewPeriod:'172800',retryPeriod:'259200',metadataURI:'https://example.com/x',phase3:false,step:4,milestones:[{allocation:'1.1234567',submissionDeadline:'2',criteria:'Deliver'}]}};
beforeEach(()=>{vi.unstubAllGlobals();vi.restoreAllMocks();sessionStorage.clear();});
afterEach(()=>vi.unstubAllGlobals());
it.each([0,1,2,3,4])('restores step %i and exact raw monetary strings including invalid drafts',step=>{
  const value={...draft,fields:{...draft.fields,step}};expect(saveCreateDraft(value)).toBe(true);expect(loadCreateDraft().draft).toEqual(value);
});
it.each(['{','null',JSON.stringify({...draft,version:2}),JSON.stringify({...draft,chainId:1}),JSON.stringify({...draft,fields:{...draft.fields,goal:1}}),JSON.stringify({...draft,account:'bad'}),JSON.stringify({...draft,fields:{...draft.fields,step:5}})])('fails safely on incompatible schema %s',raw=>{
  sessionStorage.setItem(CREATE_DRAFT_KEY,raw);expect(loadCreateDraft().draft).toBeUndefined();expect(loadCreateDraft().notice).toBeTruthy();
});
it('whitelists fields and stores no transaction or provider state',()=>{
  sessionStorage.setItem(CREATE_DRAFT_KEY,JSON.stringify({...draft,hash:'secret',signature:'secret',provider:{},fields:{...draft.fields,allowance:'secret',milestones:[{...draft.fields.milestones[0],transaction:'secret'}]}}));
  expect(loadCreateDraft().draft).toEqual(draft);
  clearCreateDraft();expect(sessionStorage.getItem(CREATE_DRAFT_KEY)).toBeNull();
});
it('handles unavailable storage',()=>{
  vi.stubGlobal('sessionStorage',{setItem:()=>{throw Error('quota');}});
  expect(saveCreateDraft(draft)).toBe(false);
});

it('reports failed removal without losing the draft',()=>{expect(saveCreateDraft(draft)).toBe(true);const storage=sessionStorage;vi.stubGlobal('sessionStorage',{getItem:storage.getItem.bind(storage),removeItem:()=>{throw Error('blocked');}});expect(clearCreateDraft()).toBe(false);expect(loadCreateDraft().draft).toEqual(draft);});
