/** Worker-side adapter; all crypto and policy decisions stay in the approved model. */
import {evaluateSignaturePolicy, hashSignatureTypedData, SignatureLabInputError, verifySignatureTypedData,
  type SignatureHashes, type SignaturePolicyResult, type SignatureVerification} from './signatureLab';
import {MAX_SIGNATURE_JSON_CHARS, signatureFixture, type SignatureForm} from './signatureFixtures';

export interface SignatureJob {id: number; form: SignatureForm}
export type SignatureReply = {id: number; kind: 'result'; hashes?: SignatureHashes;
  verification?: SignatureVerification; policy?: SignaturePolicyResult; errors: Record<string, string>}
  | {id: number; kind: 'system-error'};

/** Field and error code. This runs in the Worker, which has no language: the page writes the text (labErrorText). */
function inputError(error: SignatureLabInputError): [string, string] {
  const path = error.path;
  if (path === 'signature') return ['signature', 'signatureFormat'];
  if (path === 'expectedSigner') return ['expectedSigner', 'signerAddress'];
  if (path.startsWith('domain.')) {
    const key = path.slice(7);
    return [key, key === 'chainId' ? 'chainId'
      : key === 'verifyingContract' ? 'contractAddress' : 'domainText'];
  }
  if (path.startsWith('policy.')) return [path.slice(7), 'policyValue'];
  return ['messageJson', 'messageSchema'];
}

export async function processSignatureJob({id, form}: SignatureJob): Promise<SignatureReply> {
  const errors: Record<string, string> = {};
  if (form.messageJson.length > MAX_SIGNATURE_JSON_CHARS) return {id, kind: 'result', errors: {messageJson: 'jsonTooLong'}};
  let message: unknown;
  try {message = JSON.parse(form.messageJson);} catch {return {id, kind: 'result', errors: {messageJson: 'jsonInvalid'}};}
  const document = {domain: {name: form.name, version: form.version, chainId: form.chainId, verifyingContract: form.verifyingContract},
    types: signatureFixture(form.fixtureId).document.types, primaryType: signatureFixture(form.fixtureId).document.primaryType, message};
  let hashes: SignatureHashes, verification: SignatureVerification | undefined, policy: SignaturePolicyResult | undefined;
  try {hashes = hashSignatureTypedData(document);} catch (error) {
    if (!(error instanceof SignatureLabInputError)) throw error;
    const [key, value] = inputError(error); return {id, kind: 'result', errors: {[key]: value}};
  }
  try {verification = await verifySignatureTypedData(document, form.signature, form.expectedSigner);} catch (error) {
    if (!(error instanceof SignatureLabInputError)) throw error;
    const [key, value] = inputError(error); errors[key] = value;
  }
  if (verification && form.fixtureId === 'authorization') {
    try {policy = await evaluateSignaturePolicy(document, form.signature, form.expectedSigner, {expectedNonce: form.expectedNonce, now: form.now});}
    catch (error) {
      if (!(error instanceof SignatureLabInputError)) throw error;
      const [key, value] = inputError(error); errors[key] = value;
    }
  }
  return {id, kind: 'result', hashes, verification, policy, errors};
}
