import {processSignatureJob, type SignatureJob, type SignatureReply} from './signatureLabUi';
const scope = globalThis as unknown as {
  onmessage: ((event: MessageEvent<SignatureJob>) => void) | null;
  postMessage: (reply: SignatureReply) => void;
};
scope.onmessage = async ({data}) => {
  try {scope.postMessage(await processSignatureJob(data));}
  catch {scope.postMessage({id: data.id, kind: 'system-error'});}
};
