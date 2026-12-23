import React from 'react';
import { Modal } from './Modal';
import { Button } from './Button';
import { AlertTriangle, Info } from 'lucide-react';

interface ConfirmationDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  consequences: string[];
  confirmLabel?: string;
  cancelLabel?: string;
  isDestructive?: boolean;
  isLoading?: boolean;
  /** Defaults to the demo wording; an action that sends a real transaction must say so here. */
  notice?: string;
  children?: React.ReactNode;
}

export const ConfirmationDialog: React.FC<ConfirmationDialogProps> = ({
  isOpen,
  onClose,
  onConfirm,
  title,
  consequences,
  confirmLabel = 'Xác nhận thực hiện',
  cancelLabel = 'Hủy bỏ',
  isDestructive = false,
  isLoading = false,
  notice = 'Đây là thao tác mô phỏng, chỉ cập nhật dữ liệu trong trình duyệt khi lưu trữ khả dụng; không ký hoặc gửi giao dịch blockchain. Hãy đọc các thay đổi bên dưới:',
  children
}) => {
  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={title}
      maxWidth="md"
      footer={
        <>
          <Button variant="outline" size="sm" onClick={onClose} disabled={isLoading} className="tl-action tl-action--secondary">
            {cancelLabel}
          </Button>
          <Button
            variant={isDestructive ? 'destructive' : 'primary'}
            size="sm"
            onClick={onConfirm}
            isLoading={isLoading}
           className="tl-action tl-action--primary">
            {confirmLabel}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className={`flex items-start gap-3 p-3.5 rounded-xl border ${
          isDestructive
            ? 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-900/60 text-rose-900 dark:text-rose-200'
            : 'bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-900/60 text-amber-900 dark:text-amber-200'
        }`}>
          {isDestructive ? (
            <AlertTriangle className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
          ) : (
            <Info className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
          )}
          <div className="text-xs leading-relaxed font-medium">
            {notice}
          </div>
        </div>

        <div>
          <h4 className="text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-2">
            Hậu quả & Thay đổi trạng thái:
          </h4>
          <ul className="space-y-2 text-xs text-slate-600 dark:text-slate-400">
            {consequences.map((item, idx) => (
              <li key={idx} className="flex items-start gap-2">
                <span className="text-slate-400 font-bold shrink-0">•</span>
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
        {children}
      </div>
    </Modal>
  );
};
