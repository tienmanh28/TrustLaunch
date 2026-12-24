import {readFileSync} from 'node:fs';

/** The headers a Cloudflare Pages `_headers` file sets on every path. This site has one rule, for `/*`; anything else is refused. */
export function pagesHeaders(file: string): Record<string, string> {
  const lines = readFileSync(file, 'utf8').split('\n').filter(line => line.trim() && !line.startsWith('#'));
  if (lines.shift() !== '/*' || lines.some(line => !line.startsWith('  ') || line.length > 2000)) throw new Error(`Unexpected rule in ${file}`);
  return Object.fromEntries(lines.map(line => {const colon = line.indexOf(':'); return [line.slice(0, colon).trim(), line.slice(colon + 1).trim()];}));
}
