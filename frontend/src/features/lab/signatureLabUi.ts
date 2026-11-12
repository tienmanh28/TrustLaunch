/** Worker-side adapter; all crypto and policy decisions stay in the approved model. */
import {evaluateSignaturePolicy, hashSignatureTypedData, SignatureLabInputError, verifySignatureTypedData,
  type SignatureHashes, type SignaturePolicyResult, type SignatureVerification} from './signatureLab';
import {MAX_SIGNATURE_JSON_CHARS, signatureFixture, type SignatureForm} from './signatureFixtures';

export interface SignatureJob {id: number; form: SignatureForm}
export type SignatureReply = {id: number; kind: 'result'; hashes?: SignatureHashes;
  verification?: SignatureVerification; policy?: SignaturePolicyResult; errors: Record<string, string>}
  | {id: number; kind: 'system-error'};

function inputError(error: SignatureLabInputError): [string, string] {
  const path = error.path;
  if (path === 'signature') return ['signature', 'Chữ ký cần 65 byte hex (0x + 130 ký tự); v phải là 0, 1, 27 hoặc 28.'];
  if (path === 'expectedSigner') return ['expectedSigner', 'Expected signer phải là địa chỉ 20 byte; kiểm tra checksum nếu dùng chữ hoa/thường.'];
  if (path.startsWith('domain.')) {
    const key = path.slice(7);
    return [key, key === 'chainId' ? 'Chain ID phải là số nguyên thập phân trong khoảng uint256.'
      : key === 'verifyingContract' ? 'Verifying contract phải là địa chỉ 20 byte với checksum hợp lệ.' : 'Tên/version cần UTF-8 hợp lệ, tối đa 1.024 byte.'];
  }
  if (path.startsWith('policy.')) return [path.slice(7), 'Giá trị policy phải là số nguyên thập phân từ 0 đến 2²⁵⁶ − 1.'];
  return ['messageJson', 'Message không khớp schema hoặc vượt giới hạn model. Dùng chuỗi thập phân cho uint256 lớn; giữ đúng kiểu, số trường và UTF-8.'];
}

export async function processSignatureJob({id, form}: SignatureJob): Promise<SignatureReply> {
  const errors: Record<string, string> = {};
  if (form.messageJson.length > MAX_SIGNATURE_JSON_CHARS) return {id, kind: 'result', errors: {messageJson: 'Message JSON vượt giới hạn 16.384 ký tự.'}};
  let message: unknown;
  try {message = JSON.parse(form.messageJson);} catch {return {id, kind: 'result', errors: {messageJson: 'Message phải là JSON hợp lệ.'}};}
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
