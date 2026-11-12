import {processMerkleJob, type MerkleJob, type MerkleReply} from './merkleLabUi';

const scope = globalThis as unknown as {
  onmessage: ((event: MessageEvent<MerkleJob>) => void) | null;
  postMessage: (reply: MerkleReply) => void;
};
scope.onmessage = ({data}) => {
  try {scope.postMessage(processMerkleJob(data));}
  catch {scope.postMessage({id: data.id, kind: 'system-error'});}
};
