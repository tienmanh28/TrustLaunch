# Public asset boundary

`bun run build && bun run check:public-runtime && bun run check:public-assets` is required in CI. Scanner walks every `dist` file recursively, including HTML, JS, JSON, source maps, CSS and binary files decoded for embedded plaintext. Empty roots, symlinks and read errors fail closed. Output contains file/rule identifiers and totals, never matched values or snippets.

The allowlist covers public VITE variable names used by app source and ambient build environment keys. Do not add authenticated RPC/gateway URLs or tokens to VITE configuration. Scanner does not inspect private `.env` values, deployed secrets or credentials. Dev-only public addresses are not deployment overrides; production config remains the reviewed manifests.

Server-only Pinata JWT/upload access token stay in `cloudflare/pinning` Worker environment (`src/pinning/worker.ts` / handler), never Pages output. Worker and `.env` artifacts in `dist` are rejected. Existing pinning auth/rotation logic is unchanged. This is a boundary check, not Worker penetration testing or a live secret audit.

25 deterministic tests use **synthetic** canaries only, outside `dist`, including redaction, nested files, all extensions, addresses/hashes accepted, forbidden bindings, unknown/dynamic VITE access, empty-root rejection, and backtick-boundary regression. No exemptions suppress findings from dependency paths.

Limits: pattern scanners can miss novel formats, split/encoded/compressed/encrypted values or credentials in path-based provider URLs. They do not prove zero vulnerabilities or replace config review, upstream dependency review, private env management, or owner release approval. No entropy rule treats public transaction hashes/contract addresses as private keys.
