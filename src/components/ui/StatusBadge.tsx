import React from 'react';
import { ProjectStatus, MilestoneStatus } from '../../types';
import { CircleDot, Clock, Vote, CheckCircle2, XCircle, ArrowUpRight } from 'lucide-react';

interface StatusBadgeProps {
  status: ProjectStatus | MilestoneStatus;
  size?: 'sm' | 'md';
  className?: string;
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({
  status,
  size = 'md',
  className = ''
}) => {
  let label = '';
  let colorClass = '';
  let Icon = CircleDot;

  switch (status) {
    case 'FUNDING':
      label = 'Đang gọi vốn';
      colorClass = 'text-teal-700 dark:text-teal-400 bg-teal-50 dark:bg-teal-950/50 border-teal-200/60 dark:border-teal-800/40';
      Icon = ArrowUpRight;
      break;
    case 'IN_PROGRESS':
      label = 'Đang thực hiện';
      colorClass = 'text-blue-700 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/50 border-blue-200/60 dark:border-blue-800/40';
      Icon = Clock;
      break;
    case 'VOTING':
      label = 'Đang biểu quyết';
      colorClass = 'text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/50 border-amber-200/60 dark:border-amber-800/40';
      Icon = Vote;
      break;
    case 'COMPLETED':
      label = 'Hoàn thành';
      colorClass = 'text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200/60 dark:border-emerald-800/40';
      Icon = CheckCircle2;
      break;
    case 'TERMINATED':
      label = 'Đã chấm dứt (Refund)';
      colorClass = 'text-rose-700 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/50 border-rose-200/60 dark:border-rose-800/40';
      Icon = XCircle;
      break;
    case 'NOT_STARTED':
      label = 'Chưa bắt đầu';
      colorClass = 'text-slate-600 dark:text-slate-400 bg-slate-100 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700';
      Icon = Clock;
      break;
    case 'APPROVED':
      label = 'Đã thông qua';
      colorClass = 'text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200/60 dark:border-emerald-800/40';
      Icon = CheckCircle2;
      break;
    case 'REJECTED':
      label = 'Bị từ chối';
      colorClass = 'text-rose-700 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/50 border-rose-200/60 dark:border-rose-800/40';
      Icon = XCircle;
      break;
    case 'RELEASED':
      label = 'Đã giải ngân';
      colorClass = 'text-teal-700 dark:text-teal-300 bg-teal-50 dark:bg-teal-950/60 border-teal-200 dark:border-teal-800/50';
      Icon = CheckCircle2;
      break;
    default:
      label = String(status);
      colorClass = 'text-slate-600 bg-slate-100 border-slate-200';
      Icon = CircleDot;
  }

  const sizeClasses = size === 'sm' 
    ? 'text-xs px-2 py-0.5 gap-1.5' 
    : 'text-xs px-2.5 py-1 gap-1.5 font-medium';

  return (
    <span
      className={`inline-flex items-center rounded-md border ${sizeClasses} ${colorClass} ${className}`}
    >
      <Icon className={size === 'sm' ? 'w-3 h-3 shrink-0' : 'w-3.5 h-3.5 shrink-0'} aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
};
