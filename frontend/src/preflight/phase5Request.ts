/** Deadlines for read-only work. No retries; a late transport result cannot become success. */
export const RPC_READ_TIMEOUT_MS=10000;
export const NETWORK_READ_TIMEOUT_MS=45000;
export const NETWORK_UI_TIMEOUT_MS=55000;
/** Final acceptance is a read-only projection that never writes the journal and needs ~70s of dual-RPC reads (67s observed live).
 * Only that route gets a longer whole-request deadline; every other route keeps 45s server / 55s UI, and each RPC call keeps RPC_READ_TIMEOUT_MS. */
export const ACCEPTANCE_READ_TIMEOUT_MS=120000;
export const ACCEPTANCE_UI_TIMEOUT_MS=130000;
const ACCEPTANCE_PATH='/api/phase5/acceptance';
export const serverReadDeadline=(path:string)=>path===ACCEPTANCE_PATH?ACCEPTANCE_READ_TIMEOUT_MS:NETWORK_READ_TIMEOUT_MS;
export const uiReadDeadline=(path:string)=>path===ACCEPTANCE_PATH?ACCEPTANCE_UI_TIMEOUT_MS:NETWORK_UI_TIMEOUT_MS;
export class ReadDeadlineError extends Error {
  constructor(readonly timeoutMs:number){super(`Read timed out after ${timeoutMs}ms; manual retry only`);this.name='ReadDeadlineError';}
}
export async function boundedRead<T>(work:(signal:AbortSignal)=>Promise<T>,timeoutMs:number,parent?:AbortSignal):Promise<T>{
  if(!Number.isSafeInteger(timeoutMs)||timeoutMs<1||timeoutMs>ACCEPTANCE_UI_TIMEOUT_MS)throw Error('Bounded read deadline required');
  const controller=new AbortController();let timer:ReturnType<typeof setTimeout>|undefined;let cancel=()=>{};
  const stop=new Promise<never>((_,reject)=>{
    const fail=(reason:unknown)=>{controller.abort(reason);reject(reason);};
    cancel=()=>fail(parent?.reason??Error('Read cancelled'));parent?.addEventListener('abort',cancel,{once:true});
    if(parent?.aborted)cancel();else timer=setTimeout(()=>fail(new ReadDeadlineError(timeoutMs)),timeoutMs);
  });
  try{return await Promise.race([Promise.resolve().then(()=>{controller.signal.throwIfAborted();return work(controller.signal);}),stop]);}
  finally{clearTimeout(timer);parent?.removeEventListener('abort',cancel);if(!controller.signal.aborted)controller.abort(Error('Read scope closed'));}
}
