import {resolve} from 'node:path';
import targets from './presentation.targets.json' with {type: 'json'};
import {resolvePresentationTarget} from './presentation.config.ts';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import {defineConfig, loadEnv} from 'vite';

export default defineConfig(({mode, command}) => {
  const env = loadEnv(mode, import.meta.dirname, '');
  const target = resolvePresentationTarget(command, mode, targets, env.VITE_APP_PRESENTATION);
  const sepoliaProxyTarget = env.SEPOLIA_RPC_PROXY_TARGET?.trim();
  const indexerApiTarget = env.INDEXER_API_TARGET?.trim();
  let governanceApiTarget: string | undefined;
  if (command === 'serve' && target.presentation === 'full-dapp' && env.GOVERNANCE_API_TARGET) {
    const u = new URL(env.GOVERNANCE_API_TARGET);
    if (u.protocol !== 'http:' || !['127.0.0.1', 'localhost'].includes(u.hostname) || u.username || u.password || u.search || u.hash || u.pathname !== '/') throw new Error('Governance proxy must be credential-free local HTTP');
    governanceApiTarget = u.href;
  }
  return {
    base: target.presentation === 'owner-review' ? '/owner/' : '/',
    plugins: [react(), tailwindcss(), {name: 'presentation-target', generateBundle() {
      this.emitFile({type: 'asset', fileName: 'presentation.json', source: JSON.stringify({presentation: target.presentation, outDir: target.outDir})});
    }}],
    define: {'import.meta.env.VITE_APP_PRESENTATION': JSON.stringify(target.presentation),
      'import.meta.env.VITE_GOVERNANCE_API_AVAILABLE': JSON.stringify(governanceApiTarget ? '1' : '0')},
    build: {outDir: target.outDir},
    // Merkle computation runs in a module Worker; its dependency graph may split into chunks.
    worker: {format: 'es'},
    resolve: {
      alias: {
        '@presentation/routes': resolve(import.meta.dirname, target.presentation === 'portfolio-public' ? 'src/app/portfolioRoutes.tsx' : target.presentation === 'owner-review' ? 'src/app/ownerRoutes.tsx' : 'src/app/fullRoutes.tsx'),
        '@': import.meta.dirname,
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modifyâfile watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
      // Optional local-only same-origin bridge for browsers that cannot reach a
      // public RPC directly. The target stays server-side (no VITE_ prefix).
      proxy: {
        ...(governanceApiTarget ? {'/api/governance': {target: governanceApiTarget, changeOrigin: true}} : {}),
        ...(indexerApiTarget ? {'/api/indexer': {target: indexerApiTarget, changeOrigin: true},
          '/api/metadata': {target: indexerApiTarget, changeOrigin: true}} : {}),
        ...(sepoliaProxyTarget ? {'/api/sepolia-rpc': {
          target: sepoliaProxyTarget,
          changeOrigin: true,
          rewrite: () => '/',
        }} : {}),
      },
    },
  };
});
