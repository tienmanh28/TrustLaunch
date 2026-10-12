# Test count audit

969 − 10 + 3 + 1 = 963. Test files giữ nguyên 87.

HomeActivityReturn.test.tsx trước lượt Demo/Navigation trùng byte-for-byte HEAD (SHA256 đối chiếu source-before.json). File có 7 declarations, trong đó it.each có 4 cases: tổng 10.

10 cases trước: CTA→activity + return anchor; breadcrumb home; 4 direct/unrelated homepageReturn state cases; Back/Forward với return push mới; reload với hardcoded context; modified click; activity search/reset. Sau thiết kế mới, file được viết lại thành 3 cases: archived Sepolia receipts/accounting; native nested Back/Forward/branch/fallback; journey classification/refund/links. evidenceViewer.test.ts thêm 1 allowlist legacy case.

Đây là thay thế/giảm số case trong lượt trước, không chỉ đổi tên. Không giữ nguyên mọi case dưới dạng unit test tương đương: modified-click được trả về Link chuẩn; state homepageReturn không còn là nguồn điều hướng. Các hành vi CTA thực tế, scroll, filter/reset, direct fallback, reload, native history, modal và legacy nested evidence có browser coverage trong demo-navigation-browser.cjs. Việc return push thêm entry trong test cũ mâu thuẫn yêu cầu native Back mới.

Lượt deploy hiện tại không sửa/xóa/skip test, không thay script/exclusion suite. Full suite được chạy lại với cấu hình hiện tại. Không dùng việc hạ số lượng làm tiêu chí PASS; xem kết quả assertions và coverage/giới hạn ở báo cáo.
