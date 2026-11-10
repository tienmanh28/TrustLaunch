import {readFileSync, readdirSync, lstatSync} from 'node:fs';
import {resolve, relative} from 'node:path';
import {fileURLToPath} from 'node:url';

// Public configuration is not a place for authenticated RPC/IPFS credentials.
export const PUBLIC_ENV_KEYS = new Set([
  'VITE_APP_PRESENTATION', 'VITE_ONCHAIN_CHAIN_ID', 'VITE_SEPOLIA_ESCROW_ADDRESS', 'VITE_SEPOLIA_ESCROW_DEPLOYMENT_BLOCK',
  // Non-secret Full DApp development configuration; the vesting module is excluded from public output.
  'VITE_VESTING_RPC_URL', 'VITE_VESTING_VAULT_ADDRESS',
  'VITE_CREDENTIAL_NFT_ADDRESS',
  'VITE_GOVERNANCE_API_AVAILABLE', 'VITE_GOVERNANCE_RPC_URL', 'VITE_GOVERNANCE_MANIFEST',
  'VITE_SEPOLIA_MOCK_USDC_ADDRESS', 'VITE_SEPOLIA_REGISTRY_ADDRESS', 'VITE_SEPOLIA_REGISTRY_DEPLOYMENT_BLOCK',
  'VITE_SEPOLIA_REVIEWER_STAKING_ADDRESS', 'VITE_SEPOLIA_REVIEW_COORDINATOR_ADDRESS',
  'VITE_SEPOLIA_REVIEW_COORDINATOR_DEPLOYMENT_BLOCK', 'VITE_SEPOLIA_RPC_URL', 'VITE_PUBLIC_PINNING_URL',
  'VITE_IPFS_PRIMARY_GATEWAY', 'VITE_IPFS_SECONDARY_GATEWAY', 'VITE_IPFS_FALLBACK_GATEWAY', 'VITE_IPFS_TIMEOUT_MS',
]);
const patterns: [string, RegExp][] = [
  ['private-key-pem', /-----BEGIN (?:RSA |EC |OPENSSH |DSA |ENCRYPTED )?PRIVATE KEY-----/],
  ['github-token', /\b(?:gh[pousr]_[A-Za-z0-9]{36,}|github_pat_[A-Za-z0-9_]{50,})\b/],
  ['aws-access-key', /\b(?:AKIA|ASIA)[A-Z0-9]{16}\b/],
  ['slack-token', /\bxox[baprs]-[A-Za-z0-9-]{20,}\b/],
  ['google-api-key', /\bAIza[A-Za-z0-9_-]{35}\b/],
  ['service-api-key', /\bsk-(?:proj-|ant-api\d+-)?[A-Za-z0-9_-]{24,}\b/],
  ['jwt-credential', /\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{16,}\b/],
  ['literal-secret-assignment', /["']?(?:private_?key|client_?secret|api_?secret|access_?token|auth_?token|password)["']?\s*[:=]\s*["'][^"'\s]{16,}["']/i],
  ['authenticated-url', /https?:\/\/[^\s"'`<>/:]+:[^\s"'`<>/@]+@/i],
  ['credential-query', /https?:\/\/[^\s"'`<>]+[?&](?:api[_-]?key|token|secret|password|jwt)=[A-Za-z0-9_%.-]{8,}/i],
  ['server-only-binding', /\b(?:PINATA_JWT|UPLOAD_ACCESS_TOKEN|DEPLOYER_PRIVATE_KEY|CLOUDFLARE_API_TOKEN|AWS_SECRET_ACCESS_KEY)\b/],
];
export type Finding = {file: string; rule: string};
function files(root: string): string[] {
  const result: string[] = [];
  for (const entry of readdirSync(root)) {
    const path = resolve(root, entry), stat = lstatSync(path);
    if (stat.isSymbolicLink()) throw new Error('Symlink in scan root; refusing incomplete scan');
    if (stat.isDirectory()) result.push(...files(path));
    else if (stat.isFile()) result.push(path);
  }
  return result.sort();
}
export function scanAssets(root: string) {
  const findings: Finding[] = []; let bytes = 0;
  const paths = files(root);
  if (!paths.length) throw new Error('Public asset directory is empty');
  for (const path of paths) {
    const data = readFileSync(path), text = data.toString('utf8'); bytes += data.length;
    const file = relative(root, path);
    if (/(?:^|\/)(?:\.env(?:\..*)?|_worker\.js(?:\/.*)?)$/.test(file)) findings.push({file, rule: 'server-artifact'});
    for (const [rule, pattern] of patterns) if (pattern.test(text)) findings.push({file, rule});
  }
  return {files: paths.length, bytes, findings};
}
export function scanPublicEnvironment(source: string, environmentKeys: string[] = Object.keys(process.env)): Finding[] {
  const findings: Finding[] = [];
  for (const key of environmentKeys.filter(key => key.startsWith('VITE_'))) {
    if (!PUBLIC_ENV_KEYS.has(key)) findings.push({file: 'build-environment', rule: 'unknown-public-env:' + key});
  }
  for (const file of files(source).filter(file => /\.(?:tsx?|jsx?)$/.test(file) && !/\.(?:test|spec)\./.test(file))) {
    const text = readFileSync(file, 'utf8');
    for (const match of text.matchAll(/import\.meta\.env(?:\.(VITE_[A-Z0-9_]+)|\[['"](VITE_[A-Z0-9_]+)['"]\])/g)) {
      const key = match[1] || match[2];
      if (!PUBLIC_ENV_KEYS.has(key)) findings.push({file: relative(source, file), rule: 'unknown-public-env:' + key});
    }
    if (/import\.meta\.env\s*\[(?!\s*['"])/.test(text)) findings.push({file: relative(source, file), rule: 'dynamic-public-env-access'});
  }
  return findings;
}
export function report(result: {files: number; bytes: number; findings: Finding[]}) {
  // Never retain matched values, snippets, offsets or credential-bearing URLs.
  return JSON.stringify({status: result.findings.length ? 'FAIL' : 'PASS', ...result}, null, 2);
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const root = resolve(import.meta.dirname, '..');
    const result = scanAssets(resolve(root, 'dist'));
    result.findings.push(...scanPublicEnvironment(resolve(root, 'src')));
    console.log(report(result));
    if (result.findings.length) process.exitCode = 1;
  } catch {console.error('FAIL: public scan could not complete (check asset directory and file permissions).'); process.exitCode = 1;}
}
