# Phase 3 handoff — immutable Phase 2 baseline 2026-10-05

**PHASE 2 = CLOSED / PASS. PROJECT C ACCEPTANCE = PASS. PHASE 3 = NOT STARTED.** Đây chỉ là handoff và planning boundary, không có Phase 3 implementation.

## Immutable baseline và CI

- Repository: `https://github.com/tienmanhITcode280605/TrustLaunch`, branch `main`.
- **Phase 2 implementation/closure commit:** `b8d9e788174c8bd9572ea8a98d4b795f86064545`, message `feat: complete TrustLaunch Phase 2 acceptance`, đã push `origin/main`.
- **CI exact SHA:** [run 37249047350](https://github.com/tienmanhITcode280605/TrustLaunch/actions/runs/37249047350), `completed/success`, frontend và contracts đều success.
- [Durable CI evidence](./evidence/phase2-closure/ci-2026-10-05.json), [closure audit](./evidence/phase2-closure/closure-audit-2026-10-05.json), [reviewed closure commit files](./PHASE2_CLOSURE_COMMIT_FILES_2026-10-05.vi.md), [final summary](./PHASE2_FINAL_SUMMARY_2026-10-05.vi.md).
- Handoff/CI-record documentation được ghi sau khi baseline CI xanh; không đổi implementation của immutable SHA trên. Muốn tái tạo baseline, checkout chính SHA trong isolated checkout, không reset workspace chứa unrelated work.
- Không có release/tag convention. **Chỉ đề xuất** `phase2-complete-2026-10-05`; chưa tạo hoặc push tag. Cần user approval riêng.

## Contracts/features Phase 3 có thể phụ thuộc

`ProjectRegistry` factory/record/Creator+slug identity/discovery, per-project `MilestoneEscrow`, supported six-decimal funding token, public metadata commitment/readback, same-provider wallet discovery/reconnect/chain guards, manual signing/receipt verification và live Sepolia detail/portfolio. Bun/SQLite local replay và static verified history là read tooling; không phải custody hoặc permission authority.

Phase 3 theo ROADMAP dự kiến `ReviewerStaking`, `ReviewCoordinator`, assigned review rounds, bounded locks/delayed unstake, pre-funded rewards và narrow result interface. Những module/interface này **chưa implementation**. Existing escrow reviewer là immutable; không thể retrofit deployed A/B/C bằng sửa source. Planning phải quyết định integration/versioned new-deployment strategy trước khi triển khai module mới.

## Invariants phải giữ

1. Registry không giữ hoặc chuyển funding token; mỗi project có escrow/accounting riêng. Financial state không lấy từ Demo, localStorage, history snapshot hoặc indexer.
2. Goal bằng tổng allocations; amounts UI dùng token units rồi convert sáu decimals. Không biến form input thành raw units hoặc đổi deadlines/terms của accepted projects.
3. Funding/release credit/withdraw/refund được phân biệt; creator withdrawable và refund liability phải fully backed; đã release không được refund lần nữa. Giữ deadline/role checks, reentrancy boundary và accounting/fuzz/invariant coverage.
4. Project ID/Creator+slug identity, metadata URI/hash commitment và Registry event/storage phải khớp. Exact canonical metadata bytes và deployment manifests không được regenerate/reformat để phục vụ Phase 3.
5. EIP-6963 selected provider giữ nguyên xuyên reconnect/requestAccounts/readback/signing. `eth_accounts` không cấp quyền; `eth_requestAccounts` chỉ qua explicit user connect. Account/chain changes bỏ stale reads; wrong chain/live-read failure phải fail closed.
6. Giữ manual transaction boundary: explicit terms confirmation, sender/chain/current-state checks, simulation, wallet do user ký, authoritative receipt/event/readback trước claim success. Ambiguous receipt/pin không tự gửi/upload lại.
7. Outer smart-account transaction và inner execution được ghi riêng. Không ép `outer tx.to == Registry` cho accepted MetaMask wrapper; xác minh inner contract/function/value/terms/effects. User resolution của C được lưu, không reopen Phase 2 vì wrapper.
8. Current authorization/balances/discovery dùng live RPC. Static history ghi cutoff/partial labels; new C vẫn discover dù chưa ở snapshot. Hosted indexer không phải Phase 2 acceptance requirement.
9. Pinata JWT và upload access token không vào frontend build/source/evidence/commit. Local `.env` untracked/gitignored mode `0600`; không đọc/in/rotate secret trong handoff. Không dùng token `VITE_*`.

## Deployment và Project C evidence

Ethereum Sepolia chainId **11155111**; production **https://trustlaunch.pages.dev**.

| Component | Exact address |
| --- | --- |
| Registry | `0xD41e0f22C003F6df0F6ff6A69b279A6d29dc2c3e` |
| MockUSDC | `0xB6e887c91aEE5bF543545ccdF2Df717844ECd609` |
| Creator | `0x3Ca48bD05892e03DB071f3ACD704AB1d578471Ce` |
| Reviewer | `0xA52992d10d8E9a6bb0689109E953F0BAb98CBF69` |
| Project A escrow | `0x07A301D4337da801B9FefC8f5c3249b009EcFdaB` |
| Project B escrow | `0x4358D56F29aEDb5Ddb630669D830594E16d54F51` |
| Project C actual escrow | `0xD586d3eE4DeC178798f142A7f902121E3a6A933e` |
| C outer DelegationManager | `0xdb9B1e94B5b69Df7e401DDbedE43491141047dB3` |

Pinning Worker `trustlaunch-pinning`, `https://trustlaunch-pinning.tienmanh1728.workers.dev/v1/pins`; public frontend deployment acceptance `f703c444-66e9-4af5-b455-e751f609fedf` từ dirty worktree trước closure commit. Git push/green CI không tự chứng minh Cloudflare production có đúng source SHA; nếu redeploy trong task sau, phải so workspace/dist/public content rồi browser acceptance.

C transaction `0x1be17b46b98350244d704f1976744e234ea1d1218b4068201e2d9173205a5dd8`, success block `11845451`; ID `0x5ead486c337716875454c01ea54a38001972f35f3804636ea260ccb4c9e964d4`, slug `phase2-sepolia-c`, title `TrustLaunch Phase 2 Sepolia C`. Goal raw `1000000`; funding deadline `1791763200`; review/retry `172800`/`259200`; milestone raw `400000`/`600000`, deadlines `1792368000`/`1792972800`. Funding/0 contribution là acceptance snapshot, không claim future live state không thay đổi.

Canonical `docs/metadata/phase2-sepolia/project-c-v1.json`: **403 bytes**, no newline; CID `bafkreiesjmodcchopidpmpvnyljszzczmljilj7ioptjgo5d5lux4qt2qu`; URI `ipfs://bafkreiesjmodcchopidpmpvnyljszzczmljilj7ioptjgo5d5lux4qt2qu`; hash `0x39fc4279f9a5e09addeef93849f539c19d53ce274c43ea65d6021f2b34e52487`. Public exact-byte readback, event/Registry/current escrow và production list/detail/new-tab deep-link/reload PASS. [Full C report](./PHASE2_PROJECT_C_POST_TRANSACTION_ACCEPTANCE_2026-10-05.vi.md).

## Known follow-ups và excluded work

- **PROD-REPUTATION-001 OPEN:** user-reported MetaMask unsafe/malicious domain warning. MetaMask/Blockaid false-positive là investigation hypothesis, chưa xác nhận source/root cause. Không mất Phase 2 acceptance; cần điều tra/resolve trước external wallet users, không weaken wallet security.
- Static history sau cutoff partial; portfolio O(projects) chưa benchmark scale; pinning quota/dedup per isolate chưa distributed hardening. Hosted indexer là future option.
- Local Forge 1.7.1 formatter khác CI; CI pin **1.8.4**, formatter/build/tests PASS. 1.8.4 nhóm 4 invariant checks thành một suite entry nên report 35 thay vì 38; giữ cả bốn checks. Có annotations về runner image/action runtime migration; không phải failed job.
- Historical `snapshot:verify` Tenderly DNS ETIMEOUT vẫn là environment outcome. Không viết lại thành snapshot failure, không claim đã rerun network verify trong closure.
- Unrelated local files giữ ngoài commit: `frontend/poc/cloudflare-indexer/` (5 files), `frontend/public/assets/trustlaunch-brand-source.png.png`. Tracked worktree sạch sau baseline commit. `.wrangler/`, `.env*`, swap files, build/node_modules/Foundry artifacts được ignore.

## Exact next recommended planning step

Tạo **Phase 3 design/ADR + acceptance/test matrix** cho `ReviewerStaking` và `ReviewCoordinator`: principal/reward ledgers, lock/unlock/delayed unstake transitions, pre-funded reward solvency, one effective review per reviewer/round, eligibility/assignment, và versioned narrow escrow integration phù hợp immutable Phase 2 deployments. Review scope/interface/invariants trước code. Chưa chọn hoặc triển khai subjective slashing; đây thuộc Phase 4 theo ROADMAP.

**PHASE 2 = CLOSED / PASS. PHASE 3 = NOT STARTED.**
