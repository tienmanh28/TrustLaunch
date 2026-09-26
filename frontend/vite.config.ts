import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import {defineConfig, loadEnv} from 'vite';

export default defineConfig(({mode}) => {
  const env = loadEnv(mode, import.meta.dirname, '');
  const sepoliaProxyTarget = env.SEPOLIA_RPC_PROXY_TARGET?.trim();
  const indexerApiTarget = env.INDEXER_API_TARGET?.trim();
  return {
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: {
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
