import type {Value} from '../../text';

export default {
  slug: 'Slug phải có 3–64 ký tự thường, số hoặc dấu gạch nối đơn ở giữa.',
  reviewer: 'Reviewer phải khác creator và khác địa chỉ zero.',
  terms: 'Mục tiêu funding hoặc thời hạn không hợp lệ.',
  uriLength: 'Metadata URI phải dài 1–256 byte.',
  milestoneCount: 'Số milestone không khớp metadata.',
  milestoneTerms: (index: Value) => `Cột mốc ${index} có số tiền hoặc hạn nộp không hợp lệ.`,
  allocationTotal: 'Tổng allocation phải bằng funding goal.',
  metadataIncomplete: 'Metadata thiếu tiêu đề, mô tả hoặc tiêu chí milestone.',
  metadataMismatch: 'Metadata tại URI không khớp hash đã ghi trên chain.',
  metadataInvalid: 'Metadata không hợp lệ.',
  metadataFormat: 'Metadata không đúng định dạng phiên bản 1.',
  ipfsUri: 'Metadata IPFS URI phải chứa CID file hợp lệ, không có path hoặc gateway URL.',
  uriInvalid: 'Metadata URI không hợp lệ.',
  uriProtocol: 'Metadata URI phải dùng HTTPS hoặc IPFS; HTTP local chỉ dùng trên Anvil.',
  uriPrivate: 'Metadata URI Sepolia không được trỏ tới localhost hoặc mạng riêng.',
  metadataHttp: (status: Value) => `Không tải được metadata: HTTP ${status}.`,
  metadataTooLarge: 'Metadata vượt quá 1 MB.',
  metadataUnread: 'Không tải được metadata.',
};
