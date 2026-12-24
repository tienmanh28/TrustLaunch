/** Submits one source payload to Etherscan. The API key goes into requests only: never into a returned message, an error or a log line. */
export type Payload = {address: string; contractName: string; compiler: string; standardJson: string; constructorArguments: string};
export type Outcome = 'already' | 'verified' | 'failed';
type Reply = {status?: string; message?: string; result?: unknown};
type Options = {key: string; chainId: number; fetch?: typeof fetch; wait?: (ms: number) => Promise<unknown>; polls?: number};

export function etherscan({key, chainId, fetch: send = fetch, wait = ms => new Promise(done => setTimeout(done, ms)), polls = 24}: Options) {
  const url = `https://api.etherscan.io/v2/api?chainid=${chainId}`;
  const clean = (text: unknown) => String(text).split(key).join('***').slice(0, 300);
  async function call(params: Record<string, string>, post = false): Promise<Reply> {
    const body = new URLSearchParams({module: 'contract', apikey: key, ...params});
    try {
      const reply = await send(post ? url : `${url}&${body}`, {...(post && {method: 'POST', body}), signal: AbortSignal.timeout(60_000)});
      if (!reply.ok) throw Error(`HTTP ${reply.status}`);
      return await reply.json() as Reply;
    } catch (cause) {throw Error(clean(cause instanceof Error ? cause.message : cause));} // a network error can quote the URL, and the URL holds the key
  }
  /** The free plan allows a few calls per second. A refused call was not processed, so it is safe to repeat. */
  async function patient(params: Record<string, string>, post = false): Promise<Reply> {
    for (let i = 0; ; i++) {
      const reply = await call(params, post);
      if (i === 4 || !/rate limit/i.test(String(reply.result))) return reply;
      await wait(2000);
    }
  }
  async function isVerified(address: string): Promise<boolean> {
    const reply = await patient({action: 'getsourcecode', address});
    if (reply.status !== '1' || !Array.isArray(reply.result)) throw Error(`Etherscan không trả lời được: ${clean(reply.result ?? reply.message)}`);
    return !!(reply.result[0] as {SourceCode?: string} | undefined)?.SourceCode;
  }
  async function verify(p: Payload): Promise<{outcome: Outcome; detail: string}> {
    if (await isVerified(p.address)) return {outcome: 'already', detail: 'đã verify từ trước, không gửi'};
    const sent = await patient({action: 'verifysourcecode', codeformat: 'solidity-standard-json-input', sourceCode: p.standardJson, contractaddress: p.address,
      contractname: p.contractName, compilerversion: `v${p.compiler}`, constructorArguements: p.constructorArguments /* Etherscan's own spelling */}, true);
    if (sent.status !== '1') return /already verified/i.test(String(sent.result)) ? {outcome: 'already', detail: 'đã verify từ trước'} : {outcome: 'failed', detail: clean(sent.result)};
    for (let i = 0; i < polls; i++) {
      await wait(5000);
      const result = String((await patient({action: 'checkverifystatus', guid: String(sent.result)})).result);
      if (/pending|in progress/i.test(result)) continue;
      return /^pass|already verified/i.test(result) ? {outcome: 'verified', detail: clean(result)} : {outcome: 'failed', detail: clean(result)};
    }
    return {outcome: 'failed', detail: `Etherscan chưa xử lý xong (guid ${clean(sent.result)}); chạy lại lệnh sau vài phút, contract đã xong sẽ được bỏ qua`};
  }
  return {isVerified, verify};
}
