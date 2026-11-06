/** Deadlines for read-only work. No retries; a late transport result cannot become success. */
export const RPC_READ_TIMEOUT_MS=10000;
export const NETWORK_READ_TIMEOUT_MS=45000;
export const NETWORK_UI_TIMEOUT_MS=55000;
export class ReadDeadlineError extends Error {
  constructor(readonly timeoutMs:number){super(`Read timed out after ${timeoutMs}ms; manual retry only`);this.name='ReadDeadlineError';}
}
export async function boundedRead<T>(work:(signal:AbortSignal)=>Promise<T>,timeoutMs:number,parent?:AbortSignal):Promise<T>{
  if(!Number.isSafeInteger(timeoutMs)||timeoutMs<1||timeoutMs>60000)throw Error('Bounded read deadline required');
  const controller=new AbortController();let timer:ReturnType<typeof setTimeout>|undefined;let cancel=()=>{};
  const stop=new Promise<never>((_,reject)=>{
    const fail=(reason:unknown)=>{controller.abort(reason);reject(reason);};
    cancel=()=>fail(parent?.reason??Error('Read cancelled'));parent?.addEventListener('abort',cancel,{once:true});
    if(parent?.aborted)cancel();else timer=setTimeout(()=>fail(new ReadDeadlineError(timeoutMs)),timeoutMs);
  });
  try{return await Promise.race([Promise.resolve().then(()=>{controller.signal.throwIfAborted();return work(controller.signal);}),stop]);}
  finally{clearTimeout(timer);parent?.removeEventListener('abort',cancel);if(!controller.signal.aborted)controller.abort(Error('Read scope closed'));}
}
