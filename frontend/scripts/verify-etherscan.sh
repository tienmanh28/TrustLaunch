#!/usr/bin/env bash
# Verify the v1 and v2 contracts on Sepolia Etherscan.
#   bash frontend/scripts/verify-etherscan.sh --dry-run   compile and compare only; no key, nothing sent to Etherscan
#   bash frontend/scripts/verify-etherscan.sh             asks for the API key, then sends what is not verified yet
# The key is typed without echo and lives only in the environment of the one process that needs it: not in a file, a log or the shell history.
set +x -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."
unset ETHERSCAN_API_KEY
if [[ "${1:-}" == --dry-run && $# -eq 1 ]]; then exec bun --no-env-file scripts/verify-etherscan.ts --dry-run; fi
[[ $# -eq 0 ]] || { echo "Chỉ nhận --dry-run hoặc không tham số" >&2; exit 2; }
[[ -t 0 ]] || { echo "Hãy chạy trong terminal để gõ API key" >&2; exit 2; }
read -rsp "Etherscan API key (không hiện khi gõ): " key; echo
[[ "$key" =~ ^[A-Za-z0-9]{20,64}$ ]] || { echo "API key không đúng dạng" >&2; exit 2; }
ETHERSCAN_API_KEY="$key" bun --no-env-file scripts/verify-etherscan.ts
