# Yêu cầu tài liệu học TrustLaunch khi dự án hoàn tất

**Trạng thái:** Yêu cầu đã được ghi nhận; chưa tạo PDF. Chỉ biên soạn bản hoàn chỉnh sau khi phạm vi triển khai thực tế của toàn dự án đã được chốt và kiểm chứng. Tài liệu này là đề bài để các giai đoạn sau không làm thất lạc mục tiêu học tập của người dùng.

## Người đọc và mục tiêu

Người đọc bắt đầu từ **số 0**: chưa cần biết blockchain, ví, token, smart contract, React hay cách kiểm thử phần mềm. Sau khi đọc, họ cần có khả năng giải thích vì sao TrustLaunch tồn tại, tiền và quyền đi qua hệ thống thế nào, tự đi từ ý tưởng đến thiết kế rồi triển khai và kiểm chứng một phiên bản tương tự, đồng thời nhận ra những gì blockchain không thể bảo đảm.

PDF cuối cùng phải là **giáo trình theo mạch kiến thức và quan hệ nhân quả**, đồng thời đạt chuẩn trình bày và kiểm chứng của **một đồ án tốt nghiệp chuyên nghiệp**. Không viết thành nhật ký theo ngày, danh sách commit, hoặc bản chép lại roadmap. Có thể dùng các quyết định và giao dịch thật làm ví dụ minh họa, nhưng luôn giải thích nguyên lý trước rồi mới chỉ ra TrustLaunch áp dụng nguyên lý đó ra sao. Mức độ chi tiết phải đủ để người mới học theo được và người có kinh nghiệm kỹ thuật kiểm tra lại từng lập luận quan trọng.

## Mạch nội dung cần có

1. **Bài toán và mục tiêu sản phẩm:** gọi vốn theo milestone, rủi ro chuyển tiền trước, vai trò creator/contributor/reviewer, điều gì có thể và không thể chứng minh bằng blockchain.
2. **Kiến thức nền vừa đủ:** giao dịch, block, gas, ví và khóa, testnet so với mainnet, ERC-20, allowance/approve, escrow, hash, URI, event, receipt và đọc trạng thái từ chain. Giải thích bằng ví dụ số đơn giản trước khi dùng thuật ngữ hoặc code.
3. **Từ yêu cầu đến kiến trúc:** phân chia dữ liệu on-chain và off-chain; trust boundary; trạng thái dự án và milestone; quyền của từng vai trò; vì sao từng thành phần được thêm vào và các phương án khác bị loại.
4. **Thiết kế tiền và trạng thái:** giải thích từng luồng bằng sơ đồ và ví dụ tính toán: faucet/approve/contribute, activation, evidence, review, finalize, creator withdrawal, timeout, refund và claim. Giải thích các invariant như tổng tiền vào, tiền đã credit/đã rút, pool hoàn tiền và số dư escrow; nêu rõ ngoại lệ, deadline và lỗi thường gặp.
5. **Xây dựng từng lớp:** cấu trúc repo, Solidity contracts, mock token, deployment/manifest, frontend và ví, RPC/ABI, event history, dữ liệu demo so với dữ liệu thật; với mỗi lớp trình bày mục đích, input/output, phần code tiêu biểu và cách tự kiểm chứng.
6. **Kiểm thử và vận hành:** unit/fuzz/invariant test, Anvil, Sepolia browser smoke test, cách đọc transaction hash/receipt/event, ví dụ thành công và thất bại có thật, và cách truy nguyên khi UI, ví và chain cho kết quả khác nhau.
7. **Các giai đoạn phát triển tiếp theo thực sự hoàn thành:** giải thích Registry, indexer, metadata, reviewer, dispute, governance hay thành phần khác **chỉ nếu chúng được triển khai**. Mỗi chương nói rõ chúng giải quyết vấn đề gì, phụ thuộc vào lớp trước ra sao, và giới hạn còn lại.
8. **Tự học và tra cứu:** từ điển thuật ngữ Việt–Anh, sơ đồ tổng thể, bảng trạng thái/quyền, bài tập tự kiểm tra có đáp án, hướng dẫn đọc code theo file, và tài liệu nguồn để đào sâu.

## Chuẩn học thuật và kỹ thuật của bản bàn giao cuối

- Có trang tên, tóm tắt, mục lục tự động, danh mục hình/bảng, danh mục chữ viết tắt, phần kết luận và phụ lục. Mở đầu phải nêu câu hỏi nghiên cứu/kỹ thuật, phạm vi, giả định, tiêu chí thành công và phương pháp kiểm chứng; kết luận phải trả lời lại những câu hỏi đó bằng bằng chứng.
- Truy vết từ **bài toán → yêu cầu → quyết định thiết kế → thành phần code → ca kiểm thử → kết quả quan sát**. Mỗi yêu cầu cốt lõi phải có cách chứng minh rõ; không dùng ảnh giao diện đẹp để thay cho bằng chứng hoạt động đúng.
- Phân tích các phương án thiết kế quan trọng và lý do chọn/bỏ, gồm custody, reviewer, deadline, refund, dữ liệu on-chain/off-chain, event history và kiến trúc nhiều dự án. Nêu chi phí, giới hạn và rủi ro còn lại của lựa chọn đã dùng.
- Trình bày mô hình đe dọa và ranh giới tin cậy: ai có thể làm gì, tài sản nào cần bảo vệ, những bất biến về tiền/quyền, hành vi khi reviewer im lặng, dữ liệu ngoài chain không truy cập được, token/RPC/ví lỗi, và điều gì chưa được audit. Không tự nhận “an toàn tuyệt đối” hoặc “đã audit” nếu chưa có bằng chứng tương ứng.
- Các phép tính, sơ đồ trạng thái và ví dụ giao dịch phải khớp contract tại phiên bản bàn giao. Với mọi số liệu thực nghiệm, ghi rõ mạng, địa chỉ/transaction hash khi công khai được, block hoặc thời điểm, cách đo, kết quả mong đợi so với kết quả quan sát, và giới hạn của phép đo.
- Tách rõ **đã triển khai và kiểm chứng**, **đã triển khai nhưng chưa nghiệm thu**, **demo/mô phỏng**, và **đề xuất tương lai**. Không dùng tương lai dự kiến để nâng mức hoàn thành của sản phẩm hiện tại.
- Trích dẫn nguồn kỹ thuật đáng tin cậy cho tiêu chuẩn, giao thức, thư viện và các khẳng định bên ngoài repo; ưu tiên tài liệu gốc và ghi ngày truy cập khi nội dung có thể thay đổi. Hình, bảng và đoạn code lấy từ nguồn khác phải ghi xuất xứ; nguồn nội bộ liên kết tới commit/file/test phù hợp.
- Viết đủ chi tiết để người khác tái lập: phiên bản công cụ, cấu hình không chứa bí mật, lệnh build/test, cách triển khai trên testnet, cách kiểm tra receipt/event/state, và cách xử lý lỗi đã gặp. Có bảng kết quả test và phần giải thích vì sao từng loại test là cần thiết.
- Biên tập hai lượt độc lập về mục tiêu: lượt **người mới** kiểm tra thuật ngữ, nhịp giảng và khả năng tự làm theo; lượt **kỹ thuật** kiểm tra tính đúng của code, toán hạch toán, quyền, deadline, giao dịch và giới hạn bảo mật. Mọi nhận định quan trọng phải truy được về code, test hoặc nguồn trích dẫn.

## Hồ sơ nguồn phải đối chiếu trước khi viết và xuất PDF

- `README.vi.md`, `docs/PRODUCT_SPEC.md`, `docs/PROTOCOL_DESIGN.md`, `docs/ROADMAP.md`, `docs/SECURITY_MODEL.vi.md`: mục tiêu, phạm vi, quyết định, trạng thái thực tế và mô hình tấn công.
- `contracts/src/`, `contracts/test/`, manifest triển khai và kết quả Foundry/Anvil: luật contract, bất biến, dữ liệu triển khai và bằng chứng kiểm thử.
- `frontend/src/`, kiểm thử frontend và ảnh/chứng cứ từ luồng trình duyệt: hành vi người dùng, dữ liệu demo so với Sepolia, lỗi và trạng thái sau reload.
- `docs/SEPOLIA_SMOKE_TEST.md` cùng báo cáo smoke test có ngày: transaction, receipt, event và những bước nghiệm thu còn thiếu. Bản báo cáo phải được cập nhật tới trạng thái cuối trước khi dùng làm ví dụ kết luận.
- Các nguồn kỹ thuật bên ngoài được kiểm tra lại tại thời điểm biên soạn; không dựa vào trí nhớ để viết số phiên bản, chuẩn hoặc khẳng định dễ thay đổi.

## Cách viết và tiêu chí bàn giao

- Viết bằng tiếng Việt dễ hiểu, định nghĩa thuật ngữ khi xuất hiện lần đầu. Dạy từ ví dụ cụ thể đến khái niệm, rồi quay lại code và dữ liệu thật.
- Với **từng thao tác của luồng người dùng**, trình bày theo cùng một cấu trúc: ai thực hiện bằng ví nào; điều kiện trước khi làm; bấm gì và ký gì; **vì sao bước này cần thiết và nó bảo vệ hoặc chứng minh điều gì**; state/tiền/quyền nào thay đổi trên contract; event và receipt nào xuất hiện; kiểm tra kết quả trên web và trên chain ra sao; nếu bỏ qua, làm sai thứ tự hoặc giao dịch thất bại thì điều gì xảy ra. Áp dụng cả cho các thao tác tưởng như nhỏ: đổi ví, đổi mạng, faucet, approve, contribute, activate, tải lại trang và đối chiếu hash/URI.
- Giải thích rõ những cặp bước dễ nhầm: `approve` chỉ cấp allowance còn `contribute` mới chuyển token; `approveMilestone` ghi quyết định còn `finalizeMilestone` mới credit khoản giải ngân; `finalize` không chuyển token cho creator cho tới khi `withdrawReleasedFunds`; submit evidence lưu commitment nhưng không chứng minh nội dung là đúng; refund phải do trạng thái/deadline hợp lệ mở ra trước khi contributor `claimRefund`.
- Dùng một ví dụ xuyên suốt với ba vai trò và số tiền cụ thể từ đầu đến cuối, kèm nhánh hoàn tiền riêng. Dạy ý nghĩa từng bước ngay tại nơi người đọc thực hiện nó, không đẩy toàn bộ lời giải thích vào phần thuật ngữ hoặc phụ lục.
- Mỗi chương có mục tiêu học, ví dụ đi xuyên suốt, sơ đồ khi quan hệ khó hiểu, một bài tự kiểm tra và phần tóm tắt điều người đọc cần nhớ.
- Dùng số liệu và transaction thật đã kiểm chứng để minh họa; phân biệt rõ dữ liệu demo, testnet và giả định. Không đưa bí mật, private key, seed phrase hoặc RPC credential vào tài liệu.
- Liên kết khái niệm với các file code và test ở phiên bản cuối. Giải thích cả giới hạn về an toàn, niềm tin vào reviewer, dữ liệu ngoài chain và khả năng thay đổi về sau.
- Trước khi xuất PDF, đối chiếu nội dung với code, tài liệu thiết kế và kết quả test cuối cùng; kiểm tra sơ đồ, tiếng Việt, liên kết, mục lục, khả năng đọc trên màn hình và khi in.
- Kiểm tra khả năng đọc của PDF ở kích thước màn hình thông thường và khi in: font tiếng Việt được nhúng, tiêu đề/bảng không vỡ trang khó đọc, hình đủ độ phân giải, liên kết hoạt động, số hình/bảng và tham chiếu chéo chính xác. Chạy lại quá trình xuất từ bản nguồn để bảo đảm có thể tái tạo file bàn giao.
- Bàn giao **một file PDF hoàn chỉnh** cùng bản nguồn có thể chỉnh sửa để về sau cập nhật. Không đánh dấu yêu cầu này hoàn thành chỉ vì đã có dàn ý hoặc file Markdown.

## Thời điểm thực hiện

Đây là sản phẩm bàn giao **khi toàn bộ dự án theo phạm vi cuối cùng đã hoàn tất**, không phải điều kiện để đóng Phase 1. Trong lúc phát triển, cập nhật đề bài này nếu phạm vi hoặc quyết định kỹ thuật thay đổi; giữ thứ tự giảng dạy từ cơ bản đến nâng cao. Trước khi viết PDF, xác định chính xác những tính năng nào đã xây xong để tài liệu không mô tả tính năng dự kiến như sản phẩm hiện hữu.
