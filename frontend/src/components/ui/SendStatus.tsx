/** The one sentence shown while the chain is read again in the background. */
export const UPDATING_NOTE = 'Đang cập nhật, chờ vài giây.';
/** Why the send-to-wallet button is waiting. A dimmed button never stands alone. */
export function SendStatus({blocked, updating = false, id}: {blocked?: boolean; updating?: boolean; id?: string}) {
  if (!blocked) return null;
  return <p id={id} role="status" className="send-status text-sm">{updating
    ? `${UPDATING_NOTE} Nội dung bạn đã nhập vẫn còn.`
    : 'Đang xác minh trạng thái hoặc ví/mạng; chưa thể ký. Nếu chờ lâu, bấm "Đọc lại từ chain".'}</p>;
}
