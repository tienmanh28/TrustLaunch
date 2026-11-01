# Phase 3 final freeze — commit plan

**READY FOR OWNER REVIEW / LOCAL COMMIT ONLY. Chưa stage, tạo branch, commit, push hoặc merge.**

Worktree duy nhất: `.worktrees/phase3-completion-sprint-20261102`. HEAD/main/local origin-main đều `1193d5c7962b307117cb49e211eac52fc8051755` tại lúc review; đây là local refs, không tuyên bố đã fetch trạng thái remote mới. Đang detached HEAD.

## Commit đề xuất

Một commit nhất quán gồm verifier/tests/CI, docs hiện hành và curated evidence. Message:

`[CF-Pages-Skip] chore(phase3): freeze revised-scope evidence and review checks`

Branch đề xuất sau khi Owner cho phép: `review/phase3-revised-scope-freeze-20261102`. Prefix commit theo convention đang dùng trong repository; không suy ra quyền publication từ prefix đó.

## Allowlist

`FROZEN-FILES.json` chứa **toàn bộ commitPaths và SHA256/size của từng tệp**. Index tự loại hash của chính nó để tránh self-reference; Owner có thể bind quyết định vào SHA256 của toàn tệp freeze manifest. Chỉ các path trong allowlist được stage; không dùng `git add .`, `git add -A` hoặc force-add ignored diagnostics.

Nhóm source chính: 6 tracked files (CI, gitignore, README Anh/Việt, docs index, matrix); 6 tệp code/docs mới (verifier,9 tests,index/status,closure,portfolio readiness). Thêm30 curated sprint proofs và12 tệp final-freeze proof/plan/index.

Raw browser failures/traces, toàn bộ inventory Phase 4, verbose API fixture output, metadata email, duplicate intermediate results và patch cũ vẫn giữ nguyên trên đĩa nhưng ignored. Các symlink dependency, build output, `.verification` binaries/libs/cache và transient fixtures không thuộc commit. Không có tệp smart contract/application runtime hoặc Phase 4 nào trong allowlist.

## Trình tự CHỈ sau approval mới của Owner

1. Xác nhận vẫn ở worktree này; base HEAD và nội dung frozen files chưa đổi; index hiện trống. Nếu khác thì review trước, không tự stage thêm tệp.
2. Tạo branch riêng từ detached HEAD, không checkout/reset worktree Phase 4 hay main.
3. Đọc `commitPaths` từ freeze manifest, kiểm lại SHA256/size cho mọi hashed entry và stage đúng danh sách đó. Kiểm exact staged paths bằng `git diff --cached --name-only`; staged diff phải chỉ có phạm vi đã duyệt.
4. Chạy `git diff --cached --check` và kiểm staged diff/stat. Bảo đảm9 evidence-tool tests và actionlint vẫn PASS; chỉ rerun scope khác nếu code mới làm thay đổi nó.
5. Commit local bằng message trên, nếu Owner đã cho phép rõ. **Dừng trước push hoặc merge**; chúng cần chỉ thị riêng. PR summary đã chuẩn bị tại `PR-SUMMARY.md`, chưa tạo remote PR.

## Readiness và giới hạn

Review source/diff, secret scan, integrity/approval binding và Phase 4 isolation PASS. Original G1/G7 vẫn BLOCKED; revised scope có approval cũ đúng hash, không phải authority/waiver mới. Toàn bộ application validation của sprint giữ PASS và source tương ứng không đổi; final verifier tests tăng8 → 9 do sửa lỗi snapshot.

Clean checkout CI chạy fixture tests không cần external evidence. Full retained verification cần archive/Owner-source evidence root bên ngoài checkout đã nêu trong docs; không đưa bản sao artifacts execution Phase 4 vào commit. Local validation không thay một GitHub Actions run trên commit tương lai.

**Owner action chính xác:** review allowlist, `REVIEW.json` và PR summary; nếu đồng ý, cho phép tạo branch và commit local đúng freeze này. Chưa cấp quyền push, merge, publish, ký/broadcast, renewal hoặc permit.
