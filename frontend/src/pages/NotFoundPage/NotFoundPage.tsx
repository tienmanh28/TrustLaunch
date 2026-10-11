import React from 'react';
import { Link } from 'react-router-dom';
import { Button } from '../../components/ui/Button';
import { Compass, Home, ShieldAlert } from 'lucide-react';

export const NotFoundPage: React.FC = () => {
  return (
    <div className="tl-page-surface min-h-[60vh] flex items-center justify-center px-4 py-16 text-center">
      <div className="max-w-md mx-auto space-y-5">
        <div className="w-16 h-16 rounded-2xl bg-teal-50 dark:bg-teal-950 flex items-center justify-center text-teal-600 mx-auto">
          <ShieldAlert className="w-8 h-8" />
        </div>

        <div className="space-y-2">
          <span className="text-xs font-sans tabular-nums font-bold text-teal-600 uppercase tracking-wider">
            Lỗi 404
          </span>
          <h1 className="text-3xl font-extrabold text-slate-900 dark:text-slate-100">
            Trang không tồn tại
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
            Đường dẫn bạn yêu cầu không tồn tại. Chọn danh sách dự án hoặc trang chủ để tiếp tục.
          </p>
        </div>

        <div className="flex items-center justify-center gap-3 pt-2">
          <Link to="/" className="tl-action tl-action--wrapper tl-link tl-link--cta">
            <Button as="span" variant="primary" size="sm" leftIcon={<Home className="w-4 h-4" />} className="tl-action tl-action--primary">
              Về trang chủ
            </Button>
          </Link>
          <Link to="/sepolia/projects">
            <Button as="span" variant="outline" size="sm" leftIcon={<Compass className="w-4 h-4" />}>
              Khám phá dự án
            </Button>
          </Link>
        </div>
      </div>
    </div>
  );
};
