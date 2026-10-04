# Public metadata upload — Pinata backend

> **Current closure checkpoint — 2026-10-05:** PHASE 2 = PASS; PROJECT C ACCEPTANCE = PASS; PHASE 3 = NOT STARTED. Xem [final summary](./PHASE2_FINAL_SUMMARY_2026-10-05.vi.md) và [Project C acceptance](./PHASE2_PROJECT_C_POST_TRANSACTION_ACCEPTANCE_2026-10-05.vi.md). Các trạng thái pending/not sent/chưa deploy bên dưới là checkpoint lịch sử theo ngày/section; giữ nguyên chronology, không phải current gate.

Implementation/local tests PASS; **live pinning/public-origin acceptance chưa PASS**. Không có key trong repo, frontend hoặc evidence; không gửi transaction. User chọn Pinata backend ngày 04/10.

## Contract

Backend độc lập: `frontend/src/pinning/handler.ts`, Node/Bun adapter `frontend/scripts/serve-pinning.ts`. Không phụ thuộc indexer service hay wallet. Frontend gọi HTTPS `/v1/pins` khi build có `VITE_PUBLIC_PINNING_URL`; không cấu hình thì download/manual URI tiếp tục hoạt động. Static Pages foundation giữ nguyên.

Request POST raw metadata JSON canonical UTF-8; `Authorization: Bearer <upload-access-token>`, Origin đúng site. Backend validate schema, size 1–65536 bytes, Keccak hash; gửi **file nguyên byte** multipart với `network=public`, JWT chỉ server tới [Pinata Upload a File](https://docs.pinata.cloud/api-reference/endpoint/upload-a-file). Validate file CID, size, single file và id; trả `{uri, hash, size, fileId}`. Không rewrite JSON. Không trả upstream payload/secret.

CORS exact origin + token, không public anonymous upload. Token upload riêng (32+ ký tự), không phải Pinata JWT; nhập trong password field, chỉ memory và xóa sau upload thành công. Giới hạn 10 attempts/phút/service instance, body bound, provider timeout 20s. Hash cache tối đa 128 entries dedup concurrent/retry request **trong cùng process**; không durable hay shared giữa replicas. Reverse proxy phải TLS, giới hạn body/time/rate ở edge nếu chạy nhiều instances. Upload timeout có thể đã pin: không retry tự động; kiểm tra Pinata trước khi upload lại. Không tuyên bố exactly-once hoặc permanent availability.

UI giữ CID sau upload để retry **readback** riêng, không repin; tải gateway public không cookie/auth, timeout/bounded stream, verify bytes/hash fail-closed, integrity mismatch không fallback. Chỉ sau readback PASS điền URI. Nếu form đổi, retry readback yêu cầu hash khớp lại; existing create gate vẫn verify URI/hash trước ký. Không sửa contracts/signing gates.

## Cấu hình và chạy

Provision server env qua secret manager hoặc file `.env` ngoài version control:

- `PINATA_JWT`: credential có quyền public file upload; không có `VITE_` prefix.
- `UPLOAD_ACCESS_TOKEN`: token riêng ngẫu nhiên ≥32 ký tự cho người được phép upload.
- `UPLOAD_ALLOWED_ORIGIN`: origin site chính xác, ví dụ `https://your-site.pages.dev`.
- `PINNING_PORT`: optional, mặc định 8788; backend bind 127.0.0.1 sau HTTPS reverse proxy.

Trong `frontend`, nạp env phía server rồi chạy `bun run serve:pinning`. Proxy HTTPS `/v1/pins` tới service. Set build variable `VITE_PUBLIC_PINNING_URL=https://your-pinning-host/v1/pins`, build lại frontend. Đừng đặt JWT/upload access token trong build vars. Local test có thể dùng origin localhost và endpoint HTTP localhost chỉ DEV.

## Gate còn lại

Cần secret/server + HTTPS endpoint trước live verification: upload một metadata thử, lấy fileId/CID, kiểm tra record trên Pinata, gateway không auth byte/hash PASS, CORS trên public origin, oversized/unauthorized/rate errors, retry readback. Không tạo project/transaction để kiểm tra off-chain upload. Các acceptance gates public deployment/C/continuous-indexer architecture trong audit mới nhất vẫn mở.
