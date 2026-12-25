import type {Value} from '../../text';

export default {
  needToken: 'Cần mã truy cập upload, không phải Pinata JWT.',
  tooLarge: 'Metadata vượt quá 64 KiB.',
  uploadFailed: (status: Value) => `Upload HTTP ${status}. Kiểm tra Pinata trước khi upload lại nếu chưa rõ kết quả.`,
  responseMismatch: 'Upload response không khớp metadata.',
  notReadBack: 'Chưa đọc lại được metadata công khai. CID đã giữ; thử lại readback, không upload lại.',
};
