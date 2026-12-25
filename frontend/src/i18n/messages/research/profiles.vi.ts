export default {
  costs: {
    fixed: 'Chi phí cố định',
    variable: 'Chi phí biến đổi',
    operating: 'Chi phí vận hành và biên gộp',
    operatingMechanism: 'Biên gộp chỉ hình thành khi tiền thu dịch vụ vượt chi phí trực tiếp. Sau đó còn nhân sự, hỗ trợ, marketing, quản lý và thuế; chưa có hóa đơn và phân bổ chi phí để tính số.',
  },
  investorEducation: [
    {
      name: 'Tài trợ trên TrustLaunch',
      description: 'Demo minh họa góp token vào escrow, nghiệm thu, giải ngân và hoàn phần còn đủ điều kiện. Chưa có hợp đồng chứng minh cổ phần, cổ tức, lãi vay, token lợi nhuận hoặc quyền nhận doanh thu.',
    },
    {
      name: 'Cổ phần',
      description: 'Quyền sở hữu doanh nghiệp theo hợp đồng và pháp luật; không tự xuất hiện khi góp mUSDC.',
    },
    {
      name: 'Vốn vay',
      description: 'Nghĩa vụ hoàn trả gốc và lãi theo điều khoản khoản vay; không phải quyền đã cấp cho người góp demo.',
    },
    {
      name: 'Tài trợ bằng token',
      description: 'Cần đọc quyền, nguồn cung và cơ chế sử dụng token. Một token testnet không tự tạo quyền kinh tế hoặc giá trị thị trường.',
    },
    {
      name: 'Chia doanh thu / chia lợi nhuận',
      description: 'Chia doanh thu dựa trên tiền bán hàng theo định nghĩa; chia lợi nhuận dựa trên kết quả sau chi phí. Cả hai cần thỏa thuận, kế toán và quyền có thể kiểm chứng; TrustLaunch chưa cấp các quyền này.',
    },
  ],
  commonRisks: [
    {
      name: 'Rủi ro tài chính và thanh khoản',
      mechanism: 'Huy động đủ token demo không cung cấp tiền để trả nhà cung cấp thực. Vốn đã giải ngân có thể không còn để hoàn trả.',
      mitigation: 'Đối chiếu ngân sách, nghĩa vụ, dòng tiền thực và điều kiện hoàn tiền trước khi tài trợ thực.',
    },
    {
      name: 'Rủi ro quản trị và bằng chứng',
      mechanism: 'Reviewer hoặc người biểu quyết có thể bỏ qua chất lượng, thông đồng hoặc chấp thuận hồ sơ không phản ánh đầu ra thực.',
      mitigation: 'Yêu cầu đối chiếu độc lập, công khai xung đột lợi ích và tiêu chí nghiệm thu; staking tạo động lực nhưng không bảo đảm sự thật.',
    },
    {
      name: 'Rủi ro smart contract',
      mechanism: 'Lỗi hợp đồng, cấu hình, ví hoặc mất khóa có thể gây mất khả năng truy cập vốn. Hợp đồng an toàn vẫn không tạo khách hàng trả tiền.',
      mitigation: 'Cần kiểm thử, kiểm toán và quản lý khóa cẩn thận (TrustLaunch chưa được kiểm toán); trang phân tích không thay đổi logic hợp đồng.',
    },
  ],
  commonQuestions: [
    {
      question: 'Vì sao doanh thu không đồng nghĩa lợi nhuận?',
      answer: 'Phải trừ giá vốn, nhân sự, vận hành, chi phí tài chính và thuế. Có hóa đơn bán hàng chưa đủ chứng minh đã thu được tiền.',
    },
    {
      question: 'Nhà đầu tư có thật sự nhận được lãi không?',
      answer: 'Người góp demo chưa có quyền cổ phần hoặc phân chia lợi nhuận được chứng minh. Không có đầy đủ lợi ích, chi phí và ngày thu/chi thì không tính ROI/IRR.',
    },
    {
      question: 'Bằng chứng on-chain có chứng minh doanh nghiệp sinh lời không?',
      answer: 'Hash có thể giúp đối chiếu nội dung và dấu thời gian. Nó không tự xác minh hóa đơn, khách trả tiền, tính chính xác của cảm biến hoặc lợi nhuận ngoài đời.',
    },
    {
      question: 'Nếu reviewer thông qua cột mốc không đạt chất lượng thì sao?',
      answer: 'Vốn có thể được giải ngân cho đầu ra không đủ dùng; phần đã giải ngân không được bảo đảm hoàn lại. Cần đánh giá độc lập ngoài chuỗi.',
    },
  ],
  dataLawJurisdiction: 'Việt Nam / EU',
  studies: {
    opentrace: {
      problem: 'Hợp tác xã và nhà phân phối cần đối chiếu nguồn gốc lô hàng qua nhiều bên; hồ sơ rời rạc hoặc nhập sai có thể làm mất niềm tin.',
      marketValidation: 'GS1 có chuẩn chia sẻ sự kiện chuỗi cung ứng EPCIS. Điều đó cho thấy có bài toán truy xuất, chưa chứng minh OpenTrace có khách hàng hay giảm hàng giả.',
      customers: 'Hợp tác xã nông nghiệp, nhà xuất khẩu và đơn vị kiểm toán chuỗi thực phẩm.',
      consequence: 'Không đối chiếu được lô hàng có thể tăng thời gian xác minh và khó khoanh vùng sự cố.',
      value: 'Hồ sơ lô hàng có dấu thời gian và lịch sử đối chiếu giữa các bên.',
      willingnessToPay: 'Giả thuyết: khách trả tiền nếu chi phí lập hồ sơ và giải quyết tranh chấp giảm; cần thử nghiệm với hợp đồng thật.',
      competitors: 'Hệ thống ERP, truy xuất QR, cơ sở dữ liệu EPCIS và đơn vị chứng nhận hiện có.',
      advantage: 'Khả năng liên thông chuẩn dữ liệu và trải nghiệm nhập liệu dễ dùng có thể tạo lợi thế; chưa có đo lường.',
      blockchain: 'Hữu ích khi nhiều bên độc lập muốn kiểm tra cùng dấu vết mà không giao toàn quyền sửa cho một bên.',
      web2: 'Cơ sở dữ liệu EPCIS, chữ ký số và nhật ký kiểm toán tập trung có thể rẻ hơn khi có đơn vị điều phối đáng tin.',
      limitations: 'Hash không ngăn được nhập nguồn gốc sai; cần liên kết lô vật lý, người kiểm định và chứng từ. Không công khai bí mật thương mại lên chuỗi.',
      revenueStreams: [
        {
          name: 'Thuê bao truy xuất theo tổ chức',
          mechanism: 'Đề xuất tính theo lô/tài khoản hoặc gói dịch vụ sau khi kiểm chứng mức sẵn sàng trả.',
        },
        {
          name: 'Dịch vụ tích hợp và hỗ trợ',
          mechanism: 'Hợp đồng tích hợp ERP và đào tạo; chưa có hợp đồng thực.',
        },
      ],
      fixedCosts: 'Đội kỹ thuật, kiểm thử bảo mật, tài liệu chuẩn.',
      variableCosts: 'Lưu trữ lô hàng, hỗ trợ nhập liệu, kiểm chứng hồ sơ và gas.',
      acquisition: 'Thử nghiệm với hợp tác xã và nhà phân phối có nhu cầu đối chiếu.',
      retention: 'Tích hợp quy trình làm việc, xuất hồ sơ và hỗ trợ tiêu chuẩn mới.',
      workingCapital: 'Có thể trả chi phí tích hợp trước khi khách nghiệm thu thanh toán.',
      capex: 'Thiết bị quét và hạ tầng tích hợp nếu cần; chưa xác minh ngân sách.',
      sustainability: 'Cần tiền thu định kỳ đủ trả hỗ trợ và kiểm chứng; không dựa vào token tăng giá.',
      fundingPurpose: 'Nghiên cứu chuẩn dữ liệu, bộ công cụ tích hợp và kiểm toán trước khi có thể bán dịch vụ.',
      milestoneMeanings: [
        'Giảm rủi ro thiết kế bằng đặc tả và prototype.',
        'Kiểm tra khách có thể thao tác quét/SDK trong quy trình thực.',
        'Đánh giá an toàn và khả năng vận hành trước mở rộng.',
      ],
      evidenceNeeded: 'Nhật ký lô thực, xác nhận hợp tác xã, thử nghiệm liên thông và báo cáo kiểm toán độc lập; ảnh QR không đủ chứng minh nguồn gốc.',
      failureCondition: 'Các đối tác không nhập dữ liệu đúng hoặc không chấp nhận chi phí sử dụng thì hệ thống không tạo giá trị đối chiếu.',
      factors: [
        {
          name: 'Xuất nhập khẩu và minh bạch',
          mechanism: 'Yêu cầu của người mua và thị trường có thể thay đổi hồ sơ cần thu thập; phải kiểm tra từng thị trường, không mặc định đạt chuẩn.',
        },
        {
          name: 'Lạm phát và nguồn cung nông sản',
          mechanism: 'Biến động chi phí nông hộ có thể làm giảm ngân sách mua phần mềm; dữ liệu truy xuất không tự ổn định nguồn cung.',
        },
        {
          name: 'Bảo mật dữ liệu chuỗi cung ứng',
          mechanism: 'Nếu công khai giá, vị trí hoặc đối tác, khách có thể ngại tham gia; cần giới hạn quyền xem.',
        },
      ],
      risks: [
        {
          name: 'Thị trường và chấp nhận',
          mechanism: 'Nông hộ có thể không thấy lợi ích đủ lớn so với công nhập liệu.',
          mitigation: 'Đo tỷ lệ sử dụng và mức sẵn sàng trả trước mở rộng.',
        },
        {
          name: 'Kỹ thuật, vận hành và dữ liệu đầu vào',
          mechanism: 'Người nhập có thể gán sai lô; chứng nhận ngoài chuỗi có thể giả.',
          mitigation: 'Kiểm tra mẫu và đối chiếu đơn vị chứng nhận.',
        },
        {
          name: 'Tuân thủ theo thị trường',
          mechanism: 'Thiếu chứng từ bắt buộc có thể khiến người mua từ chối hàng.',
          mitigation: 'Rà soát yêu cầu của từng hợp đồng và quốc gia.',
        },
      ],
      questions: [
        {
          question: 'Vì sao OpenTrace có thể cần gọi vốn?',
          answer: 'Chi phí tích hợp và kiểm toán thường đến trước doanh thu; milestone cần kiểm tra đầu ra này thay vì chỉ số marketing.',
        },
        {
          question: 'Nếu không dùng blockchain thì sao?',
          answer: 'Có thể dùng EPCIS và chữ ký số với đơn vị điều phối; chỉ thêm blockchain nếu nhu cầu đối chiếu đa bên bù được chi phí.',
        },
        {
          question: 'Nếu chi phí hỗ trợ tăng hoặc thị trường từ chối thì sao?',
          answer: 'Biên dịch vụ giảm; có thể phải đơn giản hóa sản phẩm và xác minh lại mức sẵn sàng trả.',
        },
      ],
      linkReasons: [
        'Chuỗi thực phẩm: chi phí nguyên liệu và kiểm chứng nhà cung cấp, không gán doanh thu nhà hàng cho OpenTrace.',
      ],
    },
    'desci-water-grid': {
      problem: 'Người dân và đơn vị quản lý cần dữ liệu chất lượng nước có thể đối chiếu tại địa điểm và thời gian cụ thể.',
      marketValidation: 'WHO mô tả rủi ro nước ô nhiễm và quản lý an toàn. Nguồn này không xác nhận các cảm biến demo đạt chuẩn hoặc có đơn đặt hàng.',
      customers: 'Đơn vị nghiên cứu, tổ chức cộng đồng và bên quản lý môi trường có ngân sách quan trắc.',
      consequence: 'Thiếu thông tin tin cậy có thể làm chậm phát hiện sự cố; dữ liệu cảm biến sai cũng có thể gây cảnh báo nhầm.',
      value: 'Mạng đo và dữ liệu mở có lịch sử kiểm tra, kết hợp đo thực địa.',
      willingnessToPay: 'Có thể trả cho độ tin cậy, độ phủ và dịch vụ bảo trì; cần làm rõ ai có ngân sách và ai chỉ hưởng lợi cộng đồng.',
      competitors: 'Phòng thí nghiệm, trạm quan trắc chuyên dụng và mạng IoT tập trung.',
      advantage: 'Phần cứng mở và chi phí bảo trì thấp có thể có lợi nếu độ chính xác được kiểm định.',
      blockchain: 'Có thể ghi hash tập dữ liệu và biên bản hiệu chuẩn để đối chiếu thay đổi.',
      web2: 'LoRaWAN, máy chủ dữ liệu và chữ ký thiết bị là giải pháp đơn giản hơn cho một đơn vị quản lý.',
      limitations: 'pH/TDS không thay cho xét nghiệm đầy đủ kim loại nặng. Blockchain không phát hiện cảm biến lệch hoặc lấy mẫu sai.',
      revenueStreams: [
        {
          name: 'Bán hoặc cho thuê bộ cảm biến',
          mechanism: 'Đề xuất hợp đồng thiết bị sau kiểm định; chưa có doanh thu.',
        },
        {
          name: 'Dịch vụ bảo trì và dữ liệu',
          mechanism: 'Thu định kỳ cho hiệu chuẩn, cảnh báo hoặc API nếu người mua thấy giá trị.',
        },
      ],
      fixedCosts: 'Nghiên cứu phần cứng, phần mềm bản đồ và tiêu chuẩn đo.',
      variableCosts: 'Linh kiện, truyền dữ liệu, đi hiện trường, thay cảm biến và xét nghiệm đối chứng.',
      acquisition: 'Thử nghiệm cùng bên nghiên cứu và đơn vị có ngân sách môi trường.',
      retention: 'Cam kết độ sẵn sàng, lịch hiệu chuẩn và hỗ trợ sự cố.',
      workingCapital: 'Cần tiền mua linh kiện trước khi nghiệm thu hoặc nhận tiền dịch vụ.',
      capex: 'Thiết bị đo, trạm truyền và dụng cụ hiệu chuẩn.',
      sustainability: 'Chi phí thay thế và kiểm định phải được bù bằng tiền dịch vụ; tài trợ cộng đồng có thể không ổn định.',
      fundingPurpose: 'Chế tạo mẫu, kiểm định, thử nghiệm thực địa rồi xây hệ thống cảnh báo.',
      milestoneMeanings: [
        'Kiểm tra độ bền và khả năng sản xuất phần cứng.',
        'Kiểm tra dữ liệu liên tục và đối chứng tại thực địa.',
        'Chuyển dữ liệu thành công cụ cảnh báo có thể vận hành.',
      ],
      evidenceNeeded: 'Chứng nhận hiệu chuẩn, dữ liệu gốc, bản ghi mất kết nối và mẫu phòng thí nghiệm đối chứng; hash không xác nhận chất lượng nước.',
      failureCondition: 'Không đủ độ chính xác, không có kinh phí bảo trì hoặc không có đơn vị nhận trách nhiệm cảnh báo.',
      factors: [
        {
          name: 'Ngân sách môi trường',
          mechanism: 'Nhu cầu cộng đồng có thể lớn nhưng ngân sách mua dữ liệu và quy trình nghiệm thu chưa có.',
        },
        {
          name: 'Tỷ giá và linh kiện IoT',
          mechanism: 'Giá cảm biến nhập khẩu hoặc thời gian giao hàng có thể tăng chi phí và làm chậm triển khai.',
        },
        {
          name: 'Khí hậu và vận hành thực địa',
          mechanism: 'Lũ, hạn hoặc nước ăn mòn có thể làm hỏng thiết bị; cần đánh giá tại điểm đo.',
        },
      ],
      risks: [
        {
          name: 'Thị trường và ngân sách',
          mechanism: 'Người hưởng lợi không phải người mua dịch vụ.',
          mitigation: 'Xác định bên trả tiền và kế hoạch bảo trì.',
        },
        {
          name: 'Kỹ thuật và vận hành',
          mechanism: 'Thiết bị lệch, mất điện hoặc bị phá có thể làm sai dữ liệu.',
          mitigation: 'Hiệu chuẩn, đối chứng và báo khoảng thời gian mất dữ liệu.',
        },
        {
          name: 'Trách nhiệm thông tin',
          mechanism: 'Cảnh báo sai có thể gây hiểu nhầm về an toàn nước.',
          mitigation: 'Công khai giới hạn cảm biến; không thay xét nghiệm hoặc quyết định chuyên môn.',
        },
      ],
      questions: [
        {
          question: 'Vì sao cần gọi vốn trước doanh thu?',
          answer: 'Cần mẫu thiết bị và dữ liệu kiểm định để khách hàng đánh giá, trước khi hợp đồng dịch vụ hình thành.',
        },
        {
          question: 'Nếu dùng Web2 thay blockchain?',
          answer: 'Một máy chủ có chữ ký và kiểm toán có thể đủ; blockchain chỉ thêm khả năng đối chiếu nhiều bên.',
        },
        {
          question: 'Nếu bảo trì tăng giá hoặc không có người mua dữ liệu?',
          answer: 'Cần thu hẹp độ phủ hoặc tìm hợp đồng bảo trì; đạt milestone không bảo đảm chi phí vận hành được tài trợ lâu dài.',
        },
      ],
      linkReasons: [
        'So sánh khái niệm chi đầu tư ban đầu, vận hành và thời điểm thu tiền; không so sánh lợi nhuận hai ngành.',
      ],
    },
    'zk-id-vault': {
      problem: 'Xác minh điều kiện tuổi hoặc danh tính có thể yêu cầu chia sẻ nhiều dữ liệu cá nhân hơn nhu cầu dịch vụ.',
      marketValidation: 'W3C VC 2.0 mô tả vai trò issuer, holder và verifier cùng các cân nhắc riêng tư; chưa chứng minh ví demo được tổ chức KYC chấp nhận.',
      customers: 'Đơn vị cung cấp dịch vụ cần kiểm tra điều kiện và người dùng muốn giảm lộ dữ liệu.',
      consequence: 'Sao chép giấy tờ có thể tăng rủi ro lộ thông tin; xác minh thiếu tin cậy cũng có thể cho phép người không đủ điều kiện.',
      value: 'Chứng minh thuộc tính cần thiết mà hạn chế tiết lộ dữ liệu nếu hệ thống được thiết kế và kiểm định đúng.',
      willingnessToPay: 'Bên xác minh có thể trả nếu giảm gánh nặng xử lý thông tin và vẫn đạt yêu cầu; người dùng miễn phí không chứng minh có doanh thu.',
      competitors: 'Dịch vụ KYC tập trung, đăng nhập định danh và hệ thống verifiable credentials không blockchain.',
      advantage: 'Tích hợp dễ, tổ chức cấp chứng nhận đáng tin và kiểm toán mạch có thể tạo lợi thế.',
      blockchain: 'Có thể đối chiếu trạng thái chứng nhận hoặc danh sách thu hồi theo mô hình tin cậy phù hợp.',
      web2: 'VC có chữ ký số, API trạng thái và xác minh ngoài chuỗi có thể đủ cho nhiều tổ chức.',
      limitations: 'ZK không tự xác nhận chứng nhận gốc đúng. Thu hồi, mất khóa, liên kết định danh và chi phí tạo proof vẫn cần thiết kế.',
      revenueStreams: [
        {
          name: 'Dịch vụ xác minh thuộc tính',
          mechanism: 'Đề xuất tính theo lượt xác minh hoặc gói; chưa xác minh giao dịch bán.',
        },
        {
          name: 'Tích hợp cho tổ chức',
          mechanism: 'Hợp đồng tích hợp và hỗ trợ chính sách quyền truy cập.',
        },
      ],
      fixedCosts: 'Chuyên gia mật mã, kiểm toán mạch và thiết kế bảo mật.',
      variableCosts: 'Tạo/kiểm tra proof, hỗ trợ khôi phục, lưu trạng thái và phí hạ tầng.',
      acquisition: 'Thử tích hợp với tổ chức cấp chứng nhận và bên xác minh.',
      retention: 'Giữ chất lượng, tính tương thích và quy trình thu hồi.',
      workingCapital: 'Thời gian đánh giá bảo mật và pháp lý có thể dài trước khi khách thanh toán.',
      capex: 'Hạ tầng xử lý proof nếu triển khai dịch vụ.',
      sustainability: 'Khả năng thu tiền phụ thuộc độ tin cậy của issuer và chấp nhận của verifier; riêng tư chưa đủ để có khách.',
      fundingPurpose: 'Xây mạch, kiểm toán bảo mật và tích hợp xác minh thuộc tính.',
      milestoneMeanings: [
        'Kiểm tra mạch chứng minh và giả định mật mã.',
        'Kiểm tra lưu khóa, khôi phục và trải nghiệm trên thiết bị di động.',
        'Kiểm tra SDK với bên xác minh; nhãn OAuth3 trong metadata là mô phỏng, không xác nhận một chuẩn được công nhận.',
      ],
      evidenceNeeded: 'Báo cáo kiểm toán mạch, thử nghiệm thu hồi và chứng nhận issuer; không đưa căn cước hoặc dữ liệu nhạy cảm lên chuỗi.',
      failureCondition: 'Issuer không đáng tin, verifier không chấp nhận hoặc chi phí tạo proof quá cao.',
      factors: [
        {
          name: 'Bảo vệ dữ liệu cá nhân',
          mechanism: 'Việt Nam: Luật 91/2025/QH15 có hiệu lực 01/01/2026; EU: GDPR áp dụng từ 25/05/2018. Phải rà soát phạm vi và nghĩa vụ theo nơi triển khai; không mặc định ZK đồng nghĩa tuân thủ.',
        },
        {
          name: 'Sự chấp nhận danh tính số',
          mechanism: 'Đơn vị xác minh cần hiểu mô hình tin cậy và xử lý thu hồi; yêu cầu tích hợp có thể kéo dài.',
        },
        {
          name: 'Chi phí tính toán và chính sách công nghệ',
          mechanism: 'Thiết bị người dùng yếu hoặc hạ tầng đắt có thể hạn chế sử dụng.',
        },
      ],
      risks: [
        {
          name: 'Thị trường và tích hợp',
          mechanism: 'Người dùng thích riêng tư nhưng tổ chức có thể vẫn cần hồ sơ khác.',
          mitigation: 'Thử nghiệm với verifier trước mở rộng.',
        },
        {
          name: 'Kỹ thuật và dữ liệu gốc',
          mechanism: 'Lỗi mạch, mất khóa hoặc issuer cấp sai làm chứng minh không đáng tin.',
          mitigation: 'Kiểm toán và kiểm thử quy trình cấp/thu hồi.',
        },
        {
          name: 'Tuân thủ và vận hành',
          mechanism: 'Xử lý dữ liệu hoặc khôi phục danh tính có thể không phù hợp yêu cầu áp dụng.',
          mitigation: 'Rà soát pháp lý theo quốc gia; tối thiểu hóa dữ liệu.',
        },
      ],
      questions: [
        {
          question: 'Vì sao cần vốn kiểm toán?',
          answer: 'Lỗi mạch có thể phá giá trị riêng tư và xác minh; cần kiểm định trước bán dịch vụ.',
        },
        {
          question: 'Không có blockchain vẫn xác minh được không?',
          answer: 'VC có chữ ký số và hệ thống trạng thái có thể hoạt động ngoài chuỗi.',
        },
        {
          question: 'Nếu chi phí proof tăng hoặc verifier từ chối?',
          answer: 'Phải điều chỉnh thiết kế và phương án tích hợp; lượt tải ví không thay thế hợp đồng trả phí.',
        },
      ],
      linkReasons: [
        'Mô hình API và hợp đồng doanh nghiệp: phân biệt lượt dùng với doanh thu, chi phí tính toán với biên lợi nhuận.',
      ],
    },
    'aurora-gas-profiler': {
      problem: 'Nhóm lập trình cần phát hiện thay đổi chi phí thực thi smart contract trước khi phát hành.',
      marketValidation: 'Tài liệu Ethereum mô tả gas và phí. Số người dùng/lượt tải trong metadata là câu chuyện demo, chưa phải kết quả kinh doanh đã xác minh.',
      customers: 'Nhóm phát triển Solidity, đơn vị kiểm toán và tổ chức vận hành ứng dụng EVM.',
      consequence: 'Không đo hồi quy gas có thể gây tốn phí hoặc làm một số giao dịch khó thực thi trong giới hạn gas.',
      value: 'Báo cáo thay đổi gas trong CLI/CI và hiển thị dòng mã cần kiểm tra.',
      willingnessToPay: 'Có thể trả tiền nếu tiết kiệm thời gian phát hiện lỗi và duy trì công cụ; cần so với công cụ miễn phí.',
      competitors: 'Báo cáo gas Foundry/Hardhat, profiler và quy trình kiểm toán hiện có.',
      advantage: 'Khả năng tích hợp CI, hỗ trợ compiler và giải thích rõ thay đổi có thể tạo lợi thế.',
      blockchain: 'Dữ liệu thực thi EVM phục vụ phân tích; công cụ không nhất thiết cần lưu mọi báo cáo on-chain.',
      web2: 'Plugin IDE và báo cáo CI lưu trong kho mã thường đủ; chữ ký release có thể giúp đối chiếu.',
      limitations: 'Đo gas không chứng minh an toàn hợp đồng hoặc lợi nhuận ứng dụng; kết quả phụ thuộc cấu hình compiler và mạng.',
      revenueStreams: [
        {
          name: 'Gói công cụ cho nhóm',
          mechanism: 'Đề xuất thu theo nhóm/CI, sau khi xác nhận nhu cầu trả phí.',
        },
        {
          name: 'Hỗ trợ tích hợp và kiểm toán gas',
          mechanism: 'Dịch vụ hỗ trợ cấu hình và giải thích báo cáo; chưa có khách hàng thực.',
        },
      ],
      fixedCosts: 'Đội duy trì compiler, plugin và kiểm thử.',
      variableCosts: 'Chạy phân tích, lưu báo cáo, hỗ trợ cấu hình và tương thích mạng.',
      acquisition: 'Phát hành công cụ mở và tài liệu tích hợp để nhóm dùng thử.',
      retention: 'Báo cáo hữu ích trong CI và cập nhật đúng thay đổi compiler.',
      workingCapital: 'Hợp đồng doanh nghiệp thanh toán sau tích hợp có thể tạo công nợ.',
      capex: 'Máy chạy phân tích; không mặc định cần GPU hay vốn phần cứng lớn.',
      sustainability: 'Phải có giá trị tăng thêm so với công cụ miễn phí để bù chi phí duy trì.',
      fundingPurpose: 'Phát triển CLI rồi extension, kiểm thử cấu hình và trải nghiệm lập trình.',
      milestoneMeanings: [
        'Chứng minh đo lường tái lập được trong môi trường build.',
        'Kiểm tra extension giúp lập trình viên ra quyết định mà không làm chậm quy trình.',
      ],
      evidenceNeeded: 'Benchmark tái lập với compiler cụ thể, kho mã, kết quả CI và phản hồi nhóm dùng thử; lượt tải demo không xác nhận tiền bán.',
      failureCondition: 'Kết quả không tái lập, công cụ miễn phí đáp ứng đủ hoặc chi phí hỗ trợ vượt tiền thu.',
      factors: [
        {
          name: 'Nâng cấp EVM và compiler',
          mechanism: 'Định nghĩa chi phí thực thi phụ thuộc môi trường; profiler cần cập nhật, không dùng một benchmark cho mọi mạng.',
        },
        {
          name: 'Ngân sách nhóm phát triển',
          mechanism: 'Thị trường ứng dụng có thể làm thay đổi ngân sách mua devtool; cần đo nhu cầu tổ chức.',
        },
        {
          name: 'Văn hóa mã nguồn mở',
          mechanism: 'Người dùng quen công cụ miễn phí có thể hạn chế giá bán; hỗ trợ và tích hợp cần tạo giá trị riêng.',
        },
      ],
      risks: [
        {
          name: 'Thị trường và chấp nhận',
          mechanism: 'Không có lý do trả phí so với báo cáo gas sẵn có.',
          mitigation: 'Đo thời gian tiết kiệm và ý định mua.',
        },
        {
          name: 'Kỹ thuật và vận hành',
          mechanism: 'Sai cấu hình tạo báo cáo gas gây hiểu nhầm.',
          mitigation: 'Gắn môi trường, compiler và commit vào từng kết quả.',
        },
        {
          name: 'Pháp lý và phân phối',
          mechanism: 'Giấy phép mã hoặc chính sách marketplace có thể hạn chế bán và tích hợp.',
          mitigation: 'Rà soát license và kênh phân phối.',
        },
      ],
      questions: [
        {
          question: 'Vì sao gọi vốn khi chưa có doanh thu?',
          answer: 'Duy trì tương thích nhiều môi trường cần công trước khi tổ chức quyết định mua.',
        },
        {
          question: 'Nếu không lưu on-chain thì sao?',
          answer: 'Có thể giữ report và chữ ký trong CI; tính tái lập quan trọng hơn nơi lưu hash.',
        },
        {
          question: 'Chi phí hỗ trợ tăng hoặc nhóm không trả phí?',
          answer: 'Phải thu hẹp phạm vi hỗ trợ hoặc thay đổi gói dịch vụ; tải miễn phí không chứng minh bền vững.',
        },
      ],
      linkReasons: [
        'Phần mềm cho tổ chức: kiểm tra chi phí mỗi lượt sử dụng và quyền lợi trong hợp đồng thay vì suy ra lợi nhuận từ người dùng.',
      ],
    },
    'peer-tutor-guild': {
      problem: 'Người học cần gia sư phù hợp, chất lượng và lịch học đáng tin trong mức chi trả của mình.',
      marketValidation: 'UNESCO GEM 2023 phân tích lợi ích và hạn chế của công nghệ giáo dục. Không xác nhận nền tảng demo có giấy phép hoặc người học trả phí.',
      customers: 'Sinh viên cần học kèm và gia sư sinh viên; bên trả phí có thể là người học hoặc tổ chức hỗ trợ.',
      consequence: 'Ghép sai gia sư có thể làm mất thời gian, tiền học và giảm niềm tin.',
      value: 'Kết nối, lịch học, thanh toán và xử lý tranh chấp có quy trình rõ.',
      willingnessToPay: 'Có thể trả phí nếu chất lượng và độ tin cậy cao hơn nhóm kết nối miễn phí; cần đo kết quả học và quay lại.',
      competitors: 'Nhóm gia sư, trung tâm, nền tảng học trực tuyến và marketplace tập trung.',
      advantage: 'Chất lượng tuyển chọn và giải quyết tranh chấp có thể tạo lợi thế; xếp hạng on-chain chưa chứng minh chất lượng.',
      blockchain: 'Có thể đối chiếu cam kết và lịch sử thanh toán giữa các bên nếu thật sự cần.',
      web2: 'Nền tảng tập trung với video, đánh giá và hỗ trợ có thể dễ dùng hơn ví blockchain.',
      limitations: 'Không tự xác minh năng lực gia sư, chất lượng buổi học hoặc danh tính; đánh giá công khai có thể lộ dữ liệu người học.',
      revenueStreams: [
        {
          name: 'Phí kết nối / phí dịch vụ buổi học',
          mechanism: 'Đề xuất phí theo buổi đã thực hiện; chưa có doanh thu thực.',
        },
        {
          name: 'Gói hỗ trợ học tập cho tổ chức',
          mechanism: 'Hợp đồng với tổ chức nếu kết quả được kiểm chứng.',
        },
      ],
      fixedCosts: 'Đội tuyển chọn, sản phẩm và hỗ trợ.',
      variableCosts: 'Video, thanh toán, kiểm tra chất lượng và giải quyết tranh chấp.',
      acquisition: 'Thử với cộng đồng sinh viên và tổ chức học tập.',
      retention: 'Gia sư phù hợp, lịch ổn định và chất lượng có thể kiểm tra.',
      workingCapital: 'Tiền thu học viên và nghĩa vụ trả gia sư cần đối soát; không coi toàn bộ tiền học là doanh thu nền tảng.',
      capex: 'Hạ tầng lớp học; chưa có chi đầu tư thực.',
      sustainability: 'Cần đủ phí để bù hỗ trợ và thu hút hai phía, không chỉ tăng lượt đăng ký.',
      fundingPurpose: 'Khảo sát nhu cầu, thiết kế uy tín rồi thử phòng học trực tuyến.',
      milestoneMeanings: [
        'Kiểm tra nhu cầu và cách đánh giá; số khảo sát trong metadata là mô phỏng.',
        'Kiểm tra lớp học và chất lượng dịch vụ; trạng thái bị từ chối/chấm dứt là kịch bản demo.',
      ],
      evidenceNeeded: 'Phản hồi có đồng ý sử dụng dữ liệu, buổi học thực, kết quả chất lượng, điều khoản và hồ sơ tuân thủ; không coi hash phản hồi là chất lượng đã xác minh.',
      failureCondition: 'Không đủ chất lượng, thiếu bên trả phí hoặc không đáp ứng yêu cầu áp dụng; trạng thái chấm dứt trong demo không chứng minh một vụ việc pháp lý thật.',
      factors: [
        {
          name: 'Văn hóa học kèm và thu nhập',
          mechanism: 'Nhu cầu và khả năng chi trả khác nhau theo học kỳ và cộng đồng; cần khảo sát có phương pháp.',
        },
        {
          name: 'Công nghệ và tiếp cận giáo dục',
          mechanism: 'Thiết bị, đường truyền và thiết kế lớp có thể ảnh hưởng tiếp cận, không bảo đảm hiệu quả học.',
        },
        {
          name: 'Yêu cầu giáo dục và bảo vệ dữ liệu',
          mechanism: 'Tại nơi triển khai phải rà soát giấy phép, trẻ vị thành niên, dữ liệu học viên và hợp đồng; chưa xác minh kết luận pháp lý demo.',
        },
      ],
      risks: [
        {
          name: 'Thị trường và hai phía',
          mechanism: 'Có học viên nhưng không có gia sư phù hợp, hoặc ngược lại.',
          mitigation: 'Đo tỷ lệ ghép và quay lại theo môn.',
        },
        {
          name: 'Kỹ thuật và vận hành',
          mechanism: 'Video lỗi, lớp không diễn ra hoặc đánh giá bị thao túng.',
          mitigation: 'Quy trình đối soát và hỗ trợ tranh chấp.',
        },
        {
          name: 'Tuân thủ và riêng tư',
          mechanism: 'Thiếu điều kiện vận hành hoặc lộ thông tin học viên có thể gây gián đoạn.',
          mitigation: 'Rà soát nơi cung cấp dịch vụ và quản lý dữ liệu.',
        },
      ],
      questions: [
        {
          question: 'Vì sao cần vốn khảo sát?',
          answer: 'Cần xác định môn, lịch và bên trả phí trước xây hệ thống đầy đủ; kết quả phải có thể kiểm tra.',
        },
        {
          question: 'Nếu không dùng blockchain?',
          answer: 'Một marketplace có đối soát thanh toán và đội hỗ trợ có thể đủ; giảm rào cản dùng ví.',
        },
        {
          question: 'Nếu chi phí thu hút khách tăng hoặc thị trường không chấp nhận?',
          answer: 'Phí có thể không đủ bù hỗ trợ; cần thay đổi phạm vi. Refund phần đủ điều kiện không hoàn lại thời gian học hoặc vốn đã giải ngân.',
        },
      ],
      linkReasons: [
        'Dịch vụ có người thực hiện: phân biệt lượng khách với lợi nhuận sau nhân sự và chi phí phục vụ.',
      ],
    },
    'ecochain-regenerative': {
      problem: 'Nông hộ và bên mua lợi ích môi trường cần cách đo, báo cáo và kiểm chứng thay đổi đất theo thời gian.',
      marketValidation: 'FAO mô tả khó khăn đo và giám sát carbon hữu cơ trong đất. Không xác nhận token demo là tín chỉ carbon được thị trường công nhận.',
      customers: 'Nông hộ, tổ chức hỗ trợ canh tác và bên mua có yêu cầu kiểm chứng môi trường.',
      consequence: 'Nếu không có đường cơ sở và đo độc lập, khoản chi môi trường có thể không chứng minh được lợi ích.',
      value: 'Hồ sơ lấy mẫu, phương pháp và lịch sử kiểm chứng để đối chiếu claim.',
      willingnessToPay: 'Bên mua có thể trả cho lợi ích được công nhận và không đếm trùng; cần hợp đồng, phương pháp phù hợp và xác minh độc lập.',
      competitors: 'Tổ chức đo/kiểm định, hệ thống đăng ký tín chỉ và giải pháp MRV ngoài chuỗi.',
      advantage: 'Dữ liệu thực địa tốt, phương pháp được chấp nhận và chi phí MRV thấp có thể tạo lợi thế.',
      blockchain: 'Có thể đối chiếu phát hành và chuyển chứng chỉ trong một hệ thống, hạn chế sửa lịch sử.',
      web2: 'Đăng ký tập trung có kiểm toán và kiểm định độc lập có thể đáp ứng cùng nhu cầu.',
      limitations: 'Mint token không tạo carbon thật; ảnh vệ tinh không tự xác nhận tính bổ sung, lâu dài hay không đếm trùng với hệ thống khác.',
      revenueStreams: [
        {
          name: 'Dịch vụ đo, báo cáo và kiểm chứng (MRV)',
          mechanism: 'Đề xuất hợp đồng lấy mẫu và giám sát; chưa có doanh thu.',
        },
        {
          name: 'Phí quản lý chứng chỉ được công nhận',
          mechanism: 'Chỉ có thể hình thành khi quyền và tiêu chuẩn của chứng chỉ được xác minh; token mock không được coi là tín chỉ thật.',
        },
      ],
      fixedCosts: 'Phương pháp, nghiên cứu và hợp tác phòng thí nghiệm.',
      variableCosts: 'Lấy mẫu, xét nghiệm, kiểm định, dữ liệu vệ tinh và giám sát định kỳ.',
      acquisition: 'Thử cùng tổ chức hỗ trợ nông hộ và bên mua có tiêu chí rõ.',
      retention: 'Duy trì dữ liệu theo thời gian và quy trình kiểm tra độc lập.',
      workingCapital: 'Tiền đo và giám sát có thể ra trước khi hồ sơ được chấp nhận.',
      capex: 'Dụng cụ lấy mẫu và hạ tầng dữ liệu nếu cần.',
      sustainability: 'Tiền thu phải đủ duy trì giám sát; giá token không thay nguồn doanh thu kiểm chứng.',
      fundingPurpose: 'Lấy mẫu đất, thử mô hình ước lượng rồi phát hành chứng chỉ thử nghiệm.',
      milestoneMeanings: [
        'Tạo dữ liệu nền và chất lượng mẫu.',
        'Kiểm tra sai số mô hình với dữ liệu đối chứng.',
        'Thử đăng ký/chuyển chứng chỉ; hoàn tất demo không chứng minh có doanh thu môi trường.',
      ],
      evidenceNeeded: 'Đường cơ sở, kết quả phòng thí nghiệm, sai số, kiểm chứng độc lập và hồ sơ tránh đếm trùng; token testnet chỉ minh họa.',
      failureCondition: 'Phương pháp không được chấp nhận, đo không đủ tin cậy hoặc không có bên mua lợi ích đã kiểm chứng.',
      factors: [
        {
          name: 'Khí hậu và carbon đất',
          mechanism: 'Thay đổi canh tác và điều kiện môi trường đòi hỏi giám sát phù hợp; FAO nêu khó khăn theo dõi carbon đất.',
        },
        {
          name: 'Thị trường và tiêu chuẩn môi trường',
          mechanism: 'Tiêu chuẩn hoặc điều kiện bên mua có thể thay đổi; không mặc định chứng chỉ phù hợp mọi thị trường.',
        },
        {
          name: 'Chi phí lao động và xét nghiệm',
          mechanism: 'Giá lấy mẫu, phòng thí nghiệm và giám sát có thể làm chi phí mỗi hồ sơ quá cao.',
        },
      ],
      risks: [
        {
          name: 'Thị trường và quyền kinh tế',
          mechanism: 'Không có người mua chứng chỉ hoặc không được công nhận.',
          mitigation: 'Kiểm tra tiêu chuẩn và hợp đồng trước phát hành thực.',
        },
        {
          name: 'Kỹ thuật, vận hành và oracle',
          mechanism: 'Mẫu không đại diện hoặc mô hình sai tạo claim thiếu cơ sở.',
          mitigation: 'Lấy mẫu có phương pháp, báo sai số và kiểm định độc lập.',
        },
        {
          name: 'Tuân thủ và đếm trùng',
          mechanism: 'Quyền đất hoặc chứng chỉ ngoài hệ thống có thể xung đột.',
          mitigation: 'Đối chiếu hồ sơ đất, quy tắc đăng ký và quyền sở hữu.',
        },
      ],
      questions: [
        {
          question: 'Vì sao cần vốn đo trước khi bán chứng chỉ?',
          answer: 'Lợi ích môi trường cần dữ liệu nền và giám sát, chưa tự tồn tại khi phát hành token.',
        },
        {
          question: 'Nếu thay blockchain bằng registry tập trung?',
          answer: 'Có thể phù hợp nếu đơn vị đăng ký đáng tin và có kiểm định; trọng tâm vẫn là dữ liệu ngoài chuỗi.',
        },
        {
          question: 'Nếu MRV đắt hơn hoặc bên mua không chấp nhận?',
          answer: 'Mô hình không bền vững dù đã giải ngân toàn bộ; cần điều chỉnh phương pháp hoặc dừng. Không suy ra ROI từ trạng thái hoàn thành.',
        },
      ],
      linkReasons: [
        'Khái niệm vốn nằm trong tài sản/dự án và thời điểm thu tiền; không gán lợi nhuận bất động sản cho chứng chỉ môi trường.',
      ],
    },
  },
};
