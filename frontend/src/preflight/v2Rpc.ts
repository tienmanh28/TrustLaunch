/** Two different approved RPC providers answer every question of the signing queue. Kept apart from the queue so that the rule is easy to check:
 * a provider that does not answer is replaced; a provider that answers differently is never outvoted. */
export type Rpc = {name: string; call: <T>(method: string, params?: unknown[]) => Promise<T>};
/** The provider gave no usable answer: timeout, connection error, HTTP error or rate limit. An answer such as "execution reverted" is not this. */
export class RpcDown extends Error {
  constructor(readonly rpc: string, detail: string) {super(`${rpc} không trả lời ${detail}`);}
}
export class RpcPair {
  private pair: Rpc[];
  private failures = new Map<string, number>();
  private count = 0;
  constructor(private approved: Rpc[], private replaced: (entry: {from: string; to: string; reason: string}) => void = () => undefined) {
    if (approved.length < 2 || new Set(approved.map(r => r.name)).size !== approved.length) throw Error('Cần ít nhất hai RPC khác nhà cung cấp');
    this.pair = approved.slice(0, 2);
  }
  active() {return this.pair;}
  /** The active pair first, then the other approved providers. */
  all() {return [...this.pair, ...this.approved.filter(r => !this.pair.includes(r))];}
  both<T>(method: string, params: unknown[] = []): Promise<T[]> {return Promise.all(this.pair.map(rpc => rpc.call<T>(method, params)));}
  /** Runs `work`. When a provider is down, puts the next approved one in its place and runs `work` again from the start, so that one
   * result never mixes answers of two pairs. `last` is true when no other provider is left to try. */
  async run<T>(work: (last: boolean) => Promise<T>): Promise<T> {
    for (let left = this.approved.length - 2; ; left--) try {return await work(left === 0);} catch (cause) {
      if (left === 0 || !(cause instanceof RpcDown)) throw cause;
      this.replace(cause);
    }
  }
  private replace(cause: RpcDown) {
    const from = this.pair.find(r => r.name === cause.rpc); if (!from) return; // already replaced
    this.failures.set(from.name, ++this.count);
    const next = this.approved.filter(r => !this.pair.includes(r)).reduce((a, b) => (this.failures.get(b.name) ?? 0) < (this.failures.get(a.name) ?? 0) ? b : a);
    this.pair = this.pair.map(r => r === from ? next : r);
    this.replaced({from: from.name, to: next.name, reason: cause.message});
  }
}
