# Exact-revision validation — local/staging scope

Workflow chỉ validation, không deploy/release/broadcast. Reviewer backend vẫn LOCAL/STAGING ONLY; production frontend giữ static/pinned history và existing RPC authority. Không cần production secret, private key hoặc live RPC để chạy tests.

Baseline combined archive SHA-256 `b9cf90add31c143c38fea3e62d2d83d59249e81a1fb994810de455731b7b6ea0`. CI delta chỉ workflow, ignore rules cho outputs và `.ci/**`.1.395baseline files có manifest riêng; ngoài workflow/ignore rules, application/tests/contracts/lock phải giữ bytes. `source-manifest.json` record toàn publishable tree trừ chính manifest để tránh self-hash cycle. Source fingerprint kết hợp records digest với hash manifest; source archive digest và Git SHA/tree ID là các identity khác nhau.

Profile: Linux x86_64, Bun1.4.2, Node24.19.0, Python3.14.4, Forge1.8.4, solc0.8.30, Playwright1.64.0/Chromium1248. Workflow dùng `ubuntu-24.04` và immutable action SHAs. Hosted image build vẫn mutable: lưu ImageOS/ImageVersion; không gọi đây là hermetic OS image hoặc toàn bộ supply-chain audit. Python/Node/Bun setup actions pin exact versions; Bun executable cache bị tắt. Foundry/solc/actionlint downloads phải khớp SHA256 từ official metadata, không tin cache/version string đơn độc.

```sh
python3 .ci/verify.py
python3 .ci/tools.py
python3 .ci/run.py --plan
# Chỉ trên disposable CI runner được phép provision native browser dependencies:
python3 .ci/run.py --install-browser
```

Local đã provision sẵn browser có thể truyền `--browser-cache PATH` và `--browser-library-path PATH` rõ ràng; optional `--offline-install --bun-cache PATH` dùng cache cho clean target install. Đây là profiles khai báo, không hidden developer absolute paths trong source. Không chạy `--install-browser` trên máy cần bảo toàn system packages. Nó gọi exact installed Playwright CLI để provision Chromium/native deps ở hosted runner; không tự tải CLI mới qua bunx.

Runner có26gates local,27gates hosted nếu thêm browser provisioning: workflow lint; frozen install; contract fmt/build/full tests; lint+4script typechecks; full frontend/indexer/API/packaging; native snapshot/concurrency/ownership/trust; receipt/cursor/2compatibility/operations/2HTTP probes; production build;2scanners; browser. Không giảm fuzz/invariant settings. Forge compiler dùng checksum-verified explicit binary `--use`, không cần hidden svm cache. Frontend full config giữ offline fetch guard và same native-suite exclusions như package scripts.

Probe source được import nguyên bytes từ verified prior CI bundle. Chỉ22baseline dependency-closure files từ exact Fix01/Fix02C được đưa vào test inputs; donor archive digests và từng file hash nằm trong `harness-inputs.json`. Không publish parent archives, entire prior workspaces hoặc runtime fixtures. Runner copy probes/selected baselines sang output directory mới, tạo transient module-resolution links ở đó, không sửa baseline/probe inputs.

Environment child được allowlist, HOME/TMP riêng, không inherit INDEX/VITE/private credentials. Install/tests dùng NODE_ENV=test để giữ dev dependencies; build/scanners/browser **explicit NODE_ENV=production**. Package tests dùng mock read-only RPC và temporary SQLite DELETE/WAL. Contract tests là local EVM, kể cả synthetic keys trong deployment-unit fixtures; không RPC URL, signer thật hoặc broadcast.

`verify.py` kiểm exact source paths/hashes/modes trước/sau mỗi gate và tất cả78asset hashes sau production build. Trong GitHub Actions thêm strict commit-tree/blob check: actual HEAD phải bằng GITHUB_SHA, tree đúng allowlist, không extra tracked archives/DB/env/tool binaries. Local extracted workspace không giả là Git commit; positive hosted commit attestation chỉ có sau future authorized commit/run. PR merge ref có thể tạo tree khác branch: khi đó gate phải fail và cần manifest/review cho merged revision mới.

Outputs dưới `.ci-results/`, local handoff evidence dưới `.verification/`, đều ignored và không nằm trong source publication allowlist. Runner từ chối overwrite output directory cũ; chọn `--output .ci-results/NEW_NAME` khi cần rerun. Một run sequential tránh rebuild trong khi browser dùng dist. Timeout chỉ terminate process group của gate do runner tạo, không đụng processes có sẵn.

Upload chỉ JSON metadata từ `validation/artifacts/`: source/commit identity, manifest, versions, command/exit/log digests, browser summary và asset hash map. Không upload raw logs, traces, SQLite/WAL/SHM, private env, fixtures, dependencies hoặc downloaded archives. Raw logs giữ riêng trong output `logs/` phục vụ local/runner investigation. GitHub job stdout ghi gate outcomes và failure tail từ clean synthetic test environment.

Remote plan sau owner approval: isolated checkout trên trusted/approved base, xuất đúng new publication allowlist, kiểm Git index/commit tree, chỉ push CI branch phù hợp pattern `review/phase3-combined-*` hoặc `ci/phase3-combined-*`. Required job `Exact revision validation`. Không push main hoặc tạo deployment. Lưu run URL/ID, actual SHA/tree/source fingerprint, all gate exit codes và artifact checksum. Bất kỳ source/workflow/toolchain delta sau freeze cần manifest/review/gates cho revision mới; đừng dùng old combined digest để chứng nhận new CI tree.

Rollback hiện tại: không publish/promote workspace mới; giữ baseline/evidence. Khi future CI fail, giữ outputs và dừng promotion; không format contracts để ép xanh, reset/clean source hoặc xóa live SQLite. Không thay production hoặc rollback DB trong CI task.
