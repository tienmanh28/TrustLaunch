import {Link} from 'react-router-dom';

/** Shown for a proposal or voting contract that is not in the known list. Its heading also names the browser tab. */
export function MissingProposal() {
  return <section className="mx-auto max-w-6xl space-y-3 p-4">
    <h1 className="text-2xl font-bold">Không tìm thấy đề xuất</h1>
    <p role="alert">Đường dẫn này không trỏ tới đề xuất nào trong danh sách, nên ở đây không có thao tác nào.</p>
    <Link className="tl-action tl-action--secondary tl-link" to="/governance">Xem các đề xuất đang có</Link>
  </section>;
}
