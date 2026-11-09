import {afterEach,expect,it,vi} from 'vitest';
import {boundedRead,ReadDeadlineError} from './phase5Request';
afterEach(()=>vi.useRealTimers());
it('hung read rejects at the deadline even when transport ignores abort; late completion is not accepted',async()=>{
 vi.useFakeTimers();let finish!:(v:string)=>void,signal!:AbortSignal;
 const task=boundedRead(s=>{signal=s;return new Promise<string>(r=>finish=r);},100);
 const rejected=expect(task).rejects.toBeInstanceOf(ReadDeadlineError);await vi.advanceTimersByTimeAsync(100);await rejected;expect(signal.aborted).toBe(true);finish('late');await Promise.resolve();expect(vi.getTimerCount()).toBe(0);
});
it('successful read releases its timer and does not run again',async()=>{vi.useFakeTimers();const work=vi.fn(async()=>42);expect(await boundedRead(work,100)).toBe(42);expect(vi.getTimerCount()).toBe(0);await vi.advanceTimersByTimeAsync(1000);expect(work).toHaveBeenCalledTimes(1);});
it('scope cancellation stops a child read without retry and a pre-cancelled scope never dispatches',async()=>{
 const parent=new AbortController(),work=vi.fn(()=>new Promise<never>(()=>{})),task=boundedRead(work,10000,parent.signal),rejected=expect(task).rejects.toThrow('Scope changed');await Promise.resolve();parent.abort(Error('Scope changed'));await rejected;expect(work).toHaveBeenCalledTimes(1);
 const never=vi.fn();await expect(boundedRead(never,10000,parent.signal)).rejects.toThrow('Scope changed');expect(never).not.toHaveBeenCalled();
});
// Live P5-10B: final acceptance took 67s and was cut off by the shared 45s deadline. Only that route is widened.
import {serverReadDeadline,uiReadDeadline,NETWORK_READ_TIMEOUT_MS,NETWORK_UI_TIMEOUT_MS,ACCEPTANCE_READ_TIMEOUT_MS,ACCEPTANCE_UI_TIMEOUT_MS} from './phase5Request';
const otherRoutes=['/api/phase5/network','/api/phase5/state','/api/phase5/events','/api/phase5/preview','/api/phase5/claim','/api/phase5/reconcile','/api/phase5/unknown','/api/phase5/health','/api/phase5/acceptance/','/api/phase5/acceptance?x=1',''];
it('only the acceptance route gets the longer deadline; every other route keeps 45s server / 55s UI',()=>{
 expect(serverReadDeadline('/api/phase5/acceptance')).toBe(120000);expect(uiReadDeadline('/api/phase5/acceptance')).toBe(130000);
 for(const p of otherRoutes){expect(serverReadDeadline(p)).toBe(NETWORK_READ_TIMEOUT_MS);expect(uiReadDeadline(p)).toBe(NETWORK_UI_TIMEOUT_MS);}
 expect(NETWORK_READ_TIMEOUT_MS).toBe(45000);expect(NETWORK_UI_TIMEOUT_MS).toBe(55000);expect(ACCEPTANCE_UI_TIMEOUT_MS).toBeGreaterThan(ACCEPTANCE_READ_TIMEOUT_MS);
});
it('a 67s slow-provider acceptance read completes, while the same work on any other route is still cut at 45s',async()=>{
 vi.useFakeTimers();const slow=()=>new Promise<string>(r=>setTimeout(()=>r('snapshot'),67000));
 const acceptance=boundedRead(slow,serverReadDeadline('/api/phase5/acceptance')),network=boundedRead(slow,serverReadDeadline('/api/phase5/network'));
 const cut=expect(network).rejects.toBeInstanceOf(ReadDeadlineError);await vi.advanceTimersByTimeAsync(45000);await cut;
 await vi.advanceTimersByTimeAsync(22000);await expect(acceptance).resolves.toBe('snapshot');
});
it('acceptance is still bounded: a read hanging past 120s is rejected',async()=>{
 vi.useFakeTimers();const hung=boundedRead(()=>new Promise<never>(()=>{}),serverReadDeadline('/api/phase5/acceptance'));const cut=expect(hung).rejects.toBeInstanceOf(ReadDeadlineError);
 await vi.advanceTimersByTimeAsync(119999);await vi.advanceTimersByTimeAsync(1);await cut;
});
it.each([0,-1,1.5,ACCEPTANCE_UI_TIMEOUT_MS+1,Number.POSITIVE_INFINITY])('deadline validator still rejects %s',async ms=>{await expect(boundedRead(async()=>1,ms)).rejects.toThrow(/Bounded read deadline/);});
