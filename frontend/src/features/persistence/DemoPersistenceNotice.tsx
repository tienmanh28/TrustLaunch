import {useLocation} from 'react-router-dom';
import {useProjectPersistenceIssues} from '../projects/ProjectContext';
import {useWalletPersistenceIssues} from '../wallet/WalletContext';
import type {MockStorageKey, PersistenceReason} from './safePersistence';

const labels: Record<MockStorageKey, string> = {
  trustlaunch_projects: 'Dự án', trustlaunch_votes: 'Biểu quyết', trustlaunch_refunds: 'Hoàn tiền',
  trustlaunch_activities: 'Hoạt động', trustlaunch_wallet: 'Ví mô phỏng',
};
const messages: Record<PersistenceReason, string> = {
  'read-failed': 'Không thể đọc dữ liệu mô phỏng đã lưu; phần bị ảnh hưởng đang dùng dữ liệu mẫu trong bộ nhớ.',
  'invalid-data': 'Một phần dữ liệu mô phỏng chưa thể đọc an toàn; dữ liệu gốc được giữ nguyên và phần này dùng dữ liệu mẫu tạm.',
  'write-failed': 'Không thể lưu một phần thay đổi mô phỏng; thay đổi ở phần này chỉ còn trong bộ nhớ.',
  'external-change': 'Dữ liệu mô phỏng đã thay đổi ở một tab khác; trang này tạm ngừng lưu phần bị ảnh hưởng để giữ dữ liệu mới.',
};

export function DemoPersistenceNotice() {
  const {pathname} = useLocation();
  const issues = [...useWalletPersistenceIssues(), ...useProjectPersistenceIssues()];
  if (!issues.length) return null;
  const reasons = [...new Set(issues.map(issue => issue.reason))];
  return <aside role="status" aria-live="polite" aria-label="Lưu dữ liệu mô phỏng"
    className="mx-auto max-w-6xl px-4 pt-4 text-sm text-slate-700 dark:text-slate-200">
    <p>{reasons.map(reason => messages[reason]).join(' ')} Thay đổi chưa lưu có thể mất khi tải lại trang.</p>
    <p>Phần bị ảnh hưởng: {issues.map(issue => labels[issue.key]).join(', ')}.</p>
    {pathname.startsWith('/sepolia') && <p>Giới hạn lưu dữ liệu mô phỏng không thay đổi kết nối ví hoặc thao tác Sepolia.</p>}
  </aside>;
}
