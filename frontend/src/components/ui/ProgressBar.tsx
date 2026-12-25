import React from 'react';
import {messages} from '../../i18n';

const t = () => messages('sepolia').progressBar;

interface ProgressBarProps {
  percentage: number;
  releasedPercentage?: number; // Optional dual progress (released vs in escrow)
  size?: 'sm' | 'md' | 'lg';
  showLabel?: boolean;
  className?: string;
  label?: string;
}

export const ProgressBar: React.FC<ProgressBarProps> = ({
  percentage,
  releasedPercentage,
  size = 'md',
  showLabel = false,
  className = '',
  label
}) => {
  const clampedTotal = Math.min(100, Math.max(0, percentage));
  const clampedReleased = releasedPercentage !== undefined 
    ? Math.min(clampedTotal, Math.max(0, releasedPercentage)) 
    : 0;
  const escrowOnlyPercentage = Math.max(0, clampedTotal - clampedReleased);

  const heightClasses = {
    sm: 'h-1.5',
    md: 'h-2.5',
    lg: 'h-4'
  };

  return (
    <div className={`w-full ${className}`}>
      {showLabel && (
        <div className="flex justify-between items-center text-xs text-slate-600 dark:text-slate-400 mb-1.5 font-medium">
          <span>{label || t().label}</span>
          <span className="tabular-nums font-semibold text-slate-900 dark:text-slate-100">{clampedTotal}%</span>
        </div>
      )}

      <div
        role="progressbar"
        aria-valuenow={clampedTotal}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={label || t().title}
        className={`w-full bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden flex ${heightClasses[size]}`}
      >
        {/* Released chunk */}
        {clampedReleased > 0 && (
          <div
            style={{ width: `${clampedReleased}%` }}
            className="bg-emerald-600 dark:bg-emerald-500 h-full transition-all duration-500 ease-out"
            title={t().released(clampedReleased)}
          />
        )}
        {/* In Escrow chunk */}
        <div
          style={{ width: releasedPercentage !== undefined ? `${escrowOnlyPercentage}%` : `${clampedTotal}%` }}
          className={`${releasedPercentage !== undefined ? 'bg-teal-500 dark:bg-teal-400' : 'bg-teal-600 dark:bg-teal-500'} h-full transition-all duration-500 ease-out`}
          title={releasedPercentage !== undefined ? t().inEscrow(escrowOnlyPercentage) : t().reached(clampedTotal)}
        />
      </div>
    </div>
  );
};
