import {processEvmJob, type EvmJob, type EvmReply} from './evmTransactionLabUi';
const scope = globalThis as unknown as {onmessage: ((event: MessageEvent<EvmJob>) => void) | null; postMessage: (reply: EvmReply) => void};
scope.onmessage = ({data}) => {
  try {scope.postMessage(processEvmJob(data));}
  catch {scope.postMessage({id: data.id, section: data.section, kind: 'system-error'});}
};
