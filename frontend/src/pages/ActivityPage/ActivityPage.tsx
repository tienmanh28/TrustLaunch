import {ActionIcon} from '../../components/ui/ActionIcon';
import React, { useState, useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useProjects } from '../../features/projects/ProjectContext';
import { ActivityEventType } from '../../types';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { Button } from '../../components/ui/Button';
import { EmptyState } from '../../components/ui/EmptyState';
import { formatUSDC, truncateAddress, truncateTxHash, getExplorerUrl } from '../../utils/format';
import {
  Activity,
  Search,
  ExternalLink,
  Coins,
  Vote,
  FileText,
  CheckCircle2,
  RotateCcw,
  PlusCircle,
  Lock,
  Layers
} from 'lucide-react';

export const ActivityPage: React.FC = () => {
  const { globalActivities, projects } = useProjects();

  const [params,setParams]=useSearchParams();
  const update=(key:string,value:string)=>setParams(old=>{const next=new URLSearchParams(old);if(value===''||value==='ALL')next.delete(key);else next.set(key,value);return next;},{replace:true});
  const searchQuery=params.get('q')??'', selectedType=params.get('type')??'ALL', selectedProject=params.get('project')??'ALL';
  const setSearchQuery=(v:string)=>update('q',v), setSelectedType=(v:string)=>update('type',v), setSelectedProject=(v:string)=>update('project',v);

  const eventTypeOptions = [
    { value: 'ALL', label: 'Tất cả loại sự kiện' },
    { value: 'CONTRIBUTION_RECEIVED', label: 'Đóng góp vốn' },
    { value: 'VOTE_CAST', label: 'Bỏ phiếu biểu quyết' },
    { value: 'FUNDS_RELEASED', label: 'Giải ngân cột mốc' },
    { value: 'REFUND_CLAIMED', label: 'Rút hoàn tiền Escrow' },
    { value: 'PROJECT_CREATED', label: 'Khởi tạo chiến dịch' },
    { value: 'PROOF_SUBMITTED', label: 'Nộp bằng chứng' }
  ];

  const projectOptions = [
    { value: 'ALL', label: 'Tất cả dự án' },
    ...projects.map(p => ({ value: p.id, label: p.title }))
  ];

  const filteredActivities = useMemo(() => {
    return globalActivities.filter(item => {
      // Type
      if (selectedType !== 'ALL' && item.type !== selectedType) return false;

      // Project
      if (selectedProject !== 'ALL' && item.projectId !== selectedProject) return false;

      // Search
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchTitle = item.titleVi.toLowerCase().includes(q);
        const matchProj = item.projectTitle.toLowerCase().includes(q);
        const matchActor = item.actorAddress.toLowerCase().includes(q);
        const matchTx = item.txHash.toLowerCase().includes(q);
        if (!matchTitle && !matchProj && !matchActor && !matchTx) return false;
      }

      return true;
    });
  }, [globalActivities, selectedType, selectedProject, searchQuery]);

  const getEventIcon = (type: ActivityEventType) => {
    switch (type) {
      case 'CONTRIBUTION_RECEIVED':
        return <Coins className="w-4 h-4 text-teal-600" />;
      case 'VOTE_CAST':
        return <Vote className="w-4 h-4 text-amber-600" />;
      case 'FUNDS_RELEASED':
        return <CheckCircle2 className="w-4 h-4 text-emerald-600" />;
      case 'REFUND_CLAIMED':
        return <RotateCcw className="w-4 h-4 text-rose-600" />;
      case 'PROJECT_CREATED':
        return <PlusCircle className="w-4 h-4 text-blue-600" />;
      case 'PROOF_SUBMITTED':
        return <FileText className="w-4 h-4 text-purple-600" />;
      default:
        return <Activity className="w-4 h-4 text-slate-500" />;
    }
  };

  return (
    <div className="tl-page-surface activity-workspace max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-6">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <span className="text-xs font-sans tabular-nums text-emerald-700 dark:text-emerald-400 font-semibold uppercase tracking-wider">
              Dữ liệu mô phỏng trong trình duyệt
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-100">
            Nhật ký hoạt động mô phỏng
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            Quan sát nhiều dự án demo. Địa chỉ, mã giao dịch và thời gian là dữ liệu minh họa, không phải bằng chứng Sepolia.
          </p>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-4 sm:p-5 shadow-xs">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-5">
            <Input
              label="Tìm hoạt động"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder="Tìm theo địa chỉ ví (0x…), mã giao dịch (tx hash) hoặc tên sự kiện"
              leftAddon={<Search className="w-4 h-4" />}
            />
          </div>

          <div className="md:col-span-4">
            <Select
              label="Loại sự kiện"
              options={eventTypeOptions}
              value={selectedType}
              onChange={e => setSelectedType(e.target.value as any)}
            />
          </div>

          <div className="md:col-span-3">
            <Select
              label="Dự án"
              options={projectOptions}
              value={selectedProject}
              onChange={e => setSelectedProject(e.target.value)}
            />
          </div>
        </div>

        <div className="flex items-center justify-between text-xs text-slate-400 pt-3 mt-3 border-t border-slate-100 dark:border-slate-800">
          <span>Tìm thấy {filteredActivities.length} hoạt động mô phỏng</span>
          {(searchQuery || selectedType !== 'ALL' || selectedProject !== 'ALL') && (
            <button
              onClick={() => {
                setParams(previous=>{const next=new URLSearchParams(previous);['q','type','project'].forEach(key=>next.delete(key));return next;},{replace:true});
              }}
              className="tl-action tl-action--utility tl-action--refresh text-teal-600"
            ><ActionIcon kind="refresh"/>
              Đặt lại bộ lọc
            </button>
          )}
        </div>
      </div>

      {/* Activities Timeline */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs divide-y divide-slate-100 dark:divide-slate-800">
        {filteredActivities.length === 0 ? (
          <EmptyState
            icon={<Activity className="w-6 h-6" />}
            title="Không có sự kiện nào phù hợp"
            description="Hãy thử thay đổi điều kiện tìm kiếm hoặc chọn tất cả loại sự kiện."
          />
        ) : (
          filteredActivities.map(item => (
            <div
              key={item.id}
              className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-slate-50/60 dark:hover:bg-slate-800/40 transition-colors"
            >
              <div className="flex items-start gap-3.5">
                <div className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center shrink-0 mt-0.5 shadow-xs">
                  {getEventIcon(item.type)}
                </div>

                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-sm text-slate-900 dark:text-slate-100">
                      {item.titleVi}
                    </span>
                    <span className="text-slate-300 dark:text-slate-700">·</span>
                    <Link
                      to={`/projects/${item.projectId}`}
                      className="tl-action tl-action--secondary tl-link tl-link--action text-xs font-medium"
                    >
                      {item.projectTitle}
                    </Link>
                    <span className="text-[10px] font-sans tabular-nums bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-400 px-1.5 py-0.5 rounded">
                      Mô phỏng
                    </span>
                  </div>

                  <p className="text-xs text-slate-500 leading-relaxed">
                    {item.description}
                  </p>

                  <div className="flex items-center gap-3 text-[11px] text-slate-400 pt-0.5">
                    <span>Thực hiện bởi: Ví demo <span className="font-mono text-slate-600 dark:text-slate-300">{truncateAddress(item.actorAddress, 6, 4)}</span></span>
                    {item.amountUSDC !== undefined && (
                      <>
                        <span>·</span>
                        <span>Giá trị: <strong className="font-sans tabular-nums text-slate-700 dark:text-slate-200">{formatUSDC(item.amountUSDC)} USDC</strong></span>
                      </>
                    )}
                  </div>
                </div>
              </div>

              {/* Tx Hash & Timestamp */}
              <div className="flex sm:flex-col sm:items-end justify-between text-[11px] font-sans tabular-nums text-slate-400 shrink-0">
                <span>{item.timestamp}</span>
                <span className="text-xs text-slate-500 break-all" title="Dữ liệu demo · không có giao dịch explorer">
                  <span>Mã demo: {truncateTxHash(item.txHash)}</span>

                </span>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
