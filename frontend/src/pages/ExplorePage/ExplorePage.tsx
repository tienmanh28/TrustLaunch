import {ActionIcon} from '../../components/ui/ActionIcon';
import React, { useState, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useProjects } from '../../features/projects/ProjectContext';
import { ProjectCard } from '../../features/projects/ProjectCard';
import { ProjectStatus, ProjectCategory } from '../../types';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { Button } from '../../components/ui/Button';
import { Skeleton } from '../../components/ui/Skeleton';
import { EmptyState } from '../../components/ui/EmptyState';
import {
  Search,
  FolderSearch,
  AlertCircle,
  RefreshCw
} from 'lucide-react';

type SortOption = 'newest' | 'most_funded' | 'highest_goal' | 'ending_soon';

export const ExplorePage: React.FC = () => {
  const { projects } = useProjects();
  const [searchParams, setSearchParams] = useSearchParams();

  const searchQuery = searchParams.get('q') ?? '';
  const setSearchQuery = (value:string) => updateParam('q',value,'');
  const statusFilter = (searchParams.get('status') as ProjectStatus | 'ALL') || 'ALL';
  const categoryFilter = (searchParams.get('category') as ProjectCategory | 'ALL') || 'ALL';
  const sortBy = (searchParams.get('sort') as SortOption) || 'newest';

  const updateParam = (key: string, value: string, defaultValue = 'ALL') => {
    setSearchParams(previous => {
      const next = new URLSearchParams(previous);
      if (value === defaultValue) next.delete(key);
      else next.set(key, value);
      return next;
    },{replace:true});
  };

  // Interactive demo states for testing loading and error states
  const [isLoading, setIsLoading] = useState(false);
  const [hasError, setHasError] = useState(false);

  const simulateLoading = () => {
    setIsLoading(true);
    setTimeout(() => {
      setIsLoading(false);
    }, 800);
  };

  const statusOptions = [
    { value: 'ALL', label: 'Tất cả trạng thái' },
    { value: 'FUNDING', label: 'Đang gọi vốn' },
    { value: 'IN_PROGRESS', label: 'Đang thực hiện' },
    { value: 'VOTING', label: 'Đang biểu quyết' },
    { value: 'COMPLETED', label: 'Hoàn thành' },
    { value: 'TERMINATED', label: 'Đã chấm dứt' }
  ];

  const categoryOptions = [
    { value: 'ALL', label: 'Tất cả danh mục' },
    { value: 'Mã nguồn mở', label: 'Mã nguồn mở' },
    { value: 'DeSci & Môi trường', label: 'DeSci & Môi trường' },
    { value: 'Bảo mật & Quyền riêng tư', label: 'Bảo mật & Quyền riêng tư' },
    { value: 'Công cụ lập trình', label: 'Công cụ lập trình' },
    { value: 'Giáo dục & Xã hội', label: 'Giáo dục & Xã hội' },
    { value: 'Cơ sở hạ tầng Web3', label: 'Cơ sở hạ tầng Web3' }
  ];

  const sortOptions = [
    { value: 'newest', label: 'Mới nhất' },
    { value: 'most_funded', label: 'Đã huy động nhiều nhất' },
    { value: 'highest_goal', label: 'Mục tiêu gọi vốn cao nhất' },
    { value: 'ending_soon', label: 'Sắp kết thúc' }
  ];

  const filteredProjects = useMemo(() => {
    return projects.filter(proj => {
      // Search text
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchTitle = proj.title.toLowerCase().includes(q);
        const matchDesc = proj.description.toLowerCase().includes(q);
        const matchTag = proj.tagline.toLowerCase().includes(q);
        if (!matchTitle && !matchDesc && !matchTag) return false;
      }

      // Status
      if (statusFilter !== 'ALL' && proj.status !== statusFilter) {
        return false;
      }

      // Category
      if (categoryFilter !== 'ALL' && proj.category !== categoryFilter) {
        return false;
      }

      return true;
    }).sort((a, b) => {
      if (sortBy === 'most_funded') return b.totalRaisedUSDC - a.totalRaisedUSDC;
      if (sortBy === 'highest_goal') return b.fundingGoalUSDC - a.fundingGoalUSDC;
      if (sortBy === 'ending_soon') return a.daysRemaining - b.daysRemaining;
      return 0; // default order
    });
  }, [projects, searchQuery, statusFilter, categoryFilter, sortBy]);

  const resetFilters = () => {
    setSearchQuery('');
    setSearchParams({});
  };

  return (
    <div className="tl-page-surface discovery-workspace max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-8">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-100">
            Khám phá chiến dịch gọi vốn
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            Dữ liệu Demo Mode để trải nghiệm giao diện. Dự án live nằm trong mục Dự án on-chain.
          </p>
        </div>

        {/* State Toggle Bar for UI Reviewers */}
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="subtle"
            size="sm"
            onClick={simulateLoading}
            leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
           className="tl-action tl-action--secondary">
            Demo Loading
          </Button>
          <Button
            variant={hasError ? 'destructive' : 'subtle'}
            size="sm"
            onClick={() => setHasError(prev => !prev)}
           className="tl-action tl-action--primary">
            {hasError ? 'Tắt Error State' : 'Demo Error State'}
          </Button>
        </div>
      </div>

      {/* Filter and Search Controls */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-4 sm:p-5 shadow-xs space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          {/* Search bar */}
          <div className="md:col-span-5">
            <Input
              value={searchQuery}
              aria-label="Tìm kiếm dự án"
              onChange={e => setSearchQuery(e.target.value)}
              placeholder="Tìm kiếm dự án, công nghệ, từ khóa..."
              leftAddon={<Search className="w-4 h-4" />}
            />
          </div>

          {/* Status Filter */}
          <div className="md:col-span-3">
            <Select
              options={statusOptions}
              value={statusFilter}
              aria-label="Lọc theo trạng thái"
              onChange={e => updateParam('status', e.target.value)}
            />
          </div>

          {/* Category Filter */}
          <div className="md:col-span-2">
            <Select
              options={categoryOptions}
              value={categoryFilter}
              aria-label="Lọc theo danh mục"
              onChange={e => updateParam('category', e.target.value)}
            />
          </div>

          {/* Sort By */}
          <div className="md:col-span-2">
            <Select
              options={sortOptions}
              value={sortBy}
              aria-label="Sắp xếp dự án"
              onChange={e => updateParam('sort', e.target.value, 'newest')}
            />
          </div>
        </div>

        {/* Active Filters Pill Row */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800/80 text-xs text-slate-500">
          <div className="flex flex-wrap items-center gap-2">
            <span>Hiển thị:</span>
            <strong className="text-slate-900 dark:text-slate-100 font-sans tabular-nums">
              {filteredProjects.length}
            </strong>
            <span>chiến dịch phù hợp</span>
          </div>

          {(searchQuery || statusFilter !== 'ALL' || categoryFilter !== 'ALL') && (
            <button
              onClick={resetFilters}
              className="tl-action tl-action--utility tl-action--refresh text-xs font-medium text-teal-600 hover:text-teal-700"
            ><ActionIcon kind="refresh"/>
              Xóa toàn bộ bộ lọc
            </button>
          )}
        </div>
      </div>

      {/* Error State Demo */}
      {hasError ? (
        <div className="p-8 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 rounded-2xl text-center space-y-3">
          <AlertCircle className="w-10 h-10 text-rose-600 mx-auto" />
          <h3 className="text-base font-bold text-rose-900 dark:text-rose-200">
            Không thể tải danh sách chiến dịch từ RPC Sepolia
          </h3>
          <p className="text-xs sm:text-sm text-rose-700 dark:text-rose-300 max-w-md mx-auto">
            Đã có lỗi mô phỏng kết nối mạng lưới hoặc timeout gateway. Vui lòng bấm thử lại để đồng bộ lại dữ liệu.
          </p>
          <Button variant="outline" size="sm" onClick={() => setHasError(false)} className="tl-action tl-action--utility tl-action--refresh"><ActionIcon kind="refresh"/>
            Thử lại kết nối
          </Button>
        </div>
      ) : isLoading ? (
        /* Skeleton Loading State */
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3, 4, 5, 6].map(n => (
            <div key={n} className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-4">
              <Skeleton className="aspect-16/9 w-full rounded-xl" />
              <div className="space-y-2">
                <Skeleton className="h-4 w-1/3" />
                <Skeleton className="h-5 w-4/5" />
                <Skeleton className="h-3 w-full" />
                <Skeleton className="h-3 w-2/3" />
              </div>
              <Skeleton className="h-2 w-full rounded-full" />
              <Skeleton className="h-9 w-full rounded-lg" />
            </div>
          ))}
        </div>
      ) : filteredProjects.length === 0 ? (
        /* Empty State */
        <EmptyState
          icon={<FolderSearch className="w-6 h-6" />}
          title="Không tìm thấy chiến dịch phù hợp"
          description="Hãy thử thay đổi từ khóa tìm kiếm hoặc bỏ chọn các điều kiện trạng thái và danh mục."
          actionLabel="Xóa bộ lọc"
          onAction={resetFilters}
        />
      ) : (
        /* Results Grid */
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredProjects.map(project => (
            <ProjectCard key={project.id} project={project} />
          ))}
        </div>
      )}
    </div>
  );
};
