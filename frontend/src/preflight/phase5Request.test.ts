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
