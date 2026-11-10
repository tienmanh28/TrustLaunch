// @vitest-environment happy-dom
import {afterEach,expect,it,vi} from 'vitest';
import {loadClaimJournal,journalKey,saveClaimJournal} from './journal';
const c={chainId:31337 as const,rpcUrl:'http://127.0.0.1:8545/',vault:`0x${'1'.repeat(40)}` as const};
afterEach(()=>{vi.restoreAllMocks();vi.unstubAllGlobals();sessionStorage.clear();});
it.each(['{','null','{}','{"phase":"pending","sender":"bad"}'])('retains an unknown blocking record when existing journal is corrupt: %s',raw=>{
  sessionStorage.setItem(journalKey(c),raw);const r=loadClaimJournal(c);expect(r?.phase).toBe('submission_unknown');expect(r?.hash).toBeUndefined();
});
it('storage read failure blocks rather than silently forgetting an unknown submission',()=>{
  const getItem=vi.fn(()=>{throw Error('unavailable');});vi.stubGlobal('sessionStorage',{getItem});
  expect(loadClaimJournal(c)?.phase).toBe('submission_unknown');expect(getItem).toHaveBeenCalledOnce();
});
it('absence is distinct from corrupt data and valid journal remains round-trip compatible',()=>{
  expect(loadClaimJournal(c)).toBeUndefined();const r={sender:c.vault,phase:'pending' as const,hash:`0x${'2'.repeat(64)}` as const};
  saveClaimJournal(c,r);expect(loadClaimJournal(c)).toEqual(r);saveClaimJournal(c);expect(loadClaimJournal(c)).toBeUndefined();
});
