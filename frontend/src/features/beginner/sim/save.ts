import {bytesToHex, hexToBytes, type Hex} from 'viem';

/** JSON for the simulated world: the values it uses that plain JSON has no word for get a one-key wrapper. */
export function pack(value: unknown): string {
  return JSON.stringify(value, function (this: Record<string, unknown>, key) {
    const item = this[key];
    return typeof item === 'bigint' ? {$n: `${item}`} : item instanceof Map ? {$map: [...item]} : item instanceof Set ? {$set: [...item]} : item instanceof Uint8Array ? {$bytes: bytesToHex(item)} : item;
  });
}
export function unpack(text: string): unknown {
  return JSON.parse(text, (_, item) => {
    if (!item || typeof item !== 'object' || Array.isArray(item)) return item;
    const [name, more] = Object.keys(item); if (more !== undefined) return item;
    return name === '$n' ? BigInt(item.$n) : name === '$map' ? new Map(item.$map) : name === '$set' ? new Set(item.$set) : name === '$bytes' ? hexToBytes(item.$bytes as Hex) : item;
  });
}
/** Copies saved fields onto a fresh object; throws unless every field is there with the type it starts with. */
export function restoreFields<T extends object>(fresh: T, saved: unknown): T {
  const from = saved as Record<string, unknown>, to = fresh as Record<string, unknown>;
  for (const name of Object.keys(to)) {
    if (to[name]?.constructor !== from[name]?.constructor) throw new Error(`Saved field ${name} does not fit.`);
    to[name] = from[name];
  }
  return fresh;
}
