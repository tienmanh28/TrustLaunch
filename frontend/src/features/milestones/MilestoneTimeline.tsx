import React, { useState } from 'react';
import { Project, Milestone } from '../../types';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { Button } from '../../components/ui/Button';
import { VoteModal } from '../voting/VoteModal';
import { formatUSDC, truncateTxHash, getExplorerUrl } from '../../utils/format';
import { 
  Calendar, 
  Coins, 
  FileText, 
  ExternalLink, 
  Vote, 
  CheckCircle2, 
  Check, 
  AlertCircle,
  ThumbsUp,
  ThumbsDown,
  Clock
} from 'lucide-react';

interface MilestoneTimelineProps {
  project: Project;
}

export const MilestoneTimeline: React.FC<MilestoneTimelineProps> = ({ project }) => {
  const [selectedMilestoneForVote, setSelectedMilestoneForVote] = useState<Milestone | null>(null);

  return (
    <div className="space-y-6">
      <div className="relative pl-6 sm:pl-8 border-l-2 border-slate-200 dark:border-slate-800 space-y-8">
        {project.milestones.map((ms, idx) => {
          const isVoting = ms.status === 'VOTING';
          const isReleased = ms.status === 'RELEASED';
          const isRejected = ms.status === 'REJECTED';

          // Node circle icon style
          let nodeColor = 'bg-slate-300 dark:bg-slate-700 text-slate-600 dark:text-slate-400';
          if (isReleased) nodeColor = 'bg-emerald-600 text-white ring-4 ring-emerald-100 dark:ring-emerald-950/60';
          else if (isVoting) nodeColor = 'bg-amber-500 text-white ring-4 ring-amber-100 dark:ring-amber-950/60 animate-pulse';
          else if (isRejected) nodeColor = 'bg-rose-600 text-white ring-4 ring-rose-100 dark:ring-rose-950/60';

          return (
            <div key={ms.id} className="relative group">
              {/* Timeline Marker */}
              <div
                className={`absolute -left-[31px] sm:-left-[39px] top-1.5 w-7 h-7 sm:w-8 sm:h-8 rounded-full flex items-center justify-center font-bold text-xs shadow-xs ${nodeColor}`}
                aria-hidden="true"
              >
                {isReleased ? <Check className="w-4 h-4" /> : idx + 1}
              </div>

              {/* Milestone Card Container */}
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 sm:p-6 shadow-xs space-y-4">
                {/* Header row */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                  <div className="flex items-center gap-3 flex-wrap">
                    <span className="text-xs font-mono font-semibold text-slate-400">
                      CỘT MỐC {ms.order}
                    </span>
                    <StatusBadge status={ms.status} size="sm" />
                  </div>

                  <div className="flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
                    <span className="flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Hạn: {ms.deadline}</span>
                    </span>
                    <span>·</span>
                    <span className="font-mono font-bold text-teal-700 dark:text-teal-400 tabular-nums">
                      {formatUSDC(ms.amountUSDC)} Mock USDC ({ms.releasePercentage}%)
                    </span>
                  </div>
                </div>

                {/* Title and Description */}
                <div>
                  <h4 className="text-base font-bold text-slate-900 dark:text-slate-100">
                    {ms.title}
                  </h4>
                  <p className="mt-1 text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                    {ms.description}
                  </p>
                </div>

                {/* Deliverables / Proof Section (if submitted) */}
                {ms.proof && (
                  <div className="p-4 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200/60 dark:border-slate-700/80 space-y-2.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                        <FileText className="w-4 h-4 text-teal-600" />
                        <span>Bằng chứng nghiệm thu (Proof of Delivery):</span>
                      </span>
                      <span className="text-slate-400">Nộp ngày: {ms.proof.submittedAt}</span>
                    </div>

                    <p className="text-xs text-slate-600 dark:text-slate-400 italic">
                      "{ms.proof.summary}"
                    </p>

                    {ms.proof.deliverables && ms.proof.deliverables.length > 0 && (
                      <div className="pt-1 flex flex-wrap gap-2">
                        {ms.proof.deliverables.map((item, dIdx) => (
                          <a
                            key={dIdx}
                            href={item.url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-teal-700 dark:text-teal-400 hover:bg-teal-50 dark:hover:bg-slate-800 transition-colors"
                          >
                            <span>{item.label}</span>
                            <ExternalLink className="w-3 h-3 text-slate-400" />
                          </a>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* Voting Results & Action */}
                {ms.voting && (
                  <div className="p-4 bg-amber-50/50 dark:bg-amber-950/20 border border-amber-200/60 dark:border-amber-900/40 rounded-xl space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Vote className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                        <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
                          {isVoting ? 'Đang mở biểu quyết cộng đồng' : 'Kết quả biểu quyết cuối cùng'}
                        </span>
                      </div>
                      <span className="text-xs text-slate-500">
                        Hạn kết thúc: {ms.voting.endsAt}
                      </span>
                    </div>

                    {/* Progress vote bars */}
                    <div className="space-y-1.5 text-xs">
                      <div className="flex justify-between items-center">
                        <span className="flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-medium">
                          <ThumbsUp className="w-3.5 h-3.5" />
                          <span>Đồng ý (Approve): {formatUSDC(ms.voting.votesFor)}</span>
                        </span>
                        <span className="flex items-center gap-1 text-rose-700 dark:text-rose-400 font-medium">
                          <ThumbsDown className="w-3.5 h-3.5" />
                          <span>Từ chối (Reject): {formatUSDC(ms.voting.votesAgainst)}</span>
                        </span>
                      </div>

                      <div className="w-full bg-slate-200 dark:bg-slate-700 rounded-full h-2 overflow-hidden flex">
                        <div
                          style={{
                            width: `${
                              (ms.voting.votesFor /
                                Math.max(1, ms.voting.votesFor + ms.voting.votesAgainst)) *
                              100
                            }%`
                          }}
                          className="bg-emerald-500 h-full"
                        />
                        <div
                          style={{
                            width: `${
                              (ms.voting.votesAgainst /
                                Math.max(1, ms.voting.votesFor + ms.voting.votesAgainst)) *
                              100
                            }%`
                          }}
                          className="bg-rose-500 h-full"
                        />
                      </div>

                      <div className="flex justify-between text-[11px] text-slate-400 pt-0.5">
                        <span>Tổng số phiếu: {ms.voting.totalVoters} ví tham gia</span>
                        <span>Quorum đạt: {ms.voting.quorumPercentage}%</span>
                      </div>
                    </div>

                    {/* Action button if currently voting */}
                    {isVoting && (
                      <div className="pt-2 flex items-center justify-between border-t border-amber-200/50 dark:border-amber-900/30">
                        <span className="text-xs text-slate-600 dark:text-slate-400">
                          {ms.voting.userVoted ? (
                            <span className="text-emerald-600 dark:text-emerald-400 font-semibold flex items-center gap-1">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>Bạn đã bỏ phiếu ({ms.voting.userVoted === 'FOR' ? 'Đồng ý' : 'Từ chối'})</span>
                            </span>
                          ) : (
                            'Bạn có quyền biểu quyết dựa trên số Mock USDC đã góp.'
                          )}
                        </span>

                        <Button
                          variant="primary"
                          size="sm"
                          onClick={() => setSelectedMilestoneForVote(ms)}
                          leftIcon={<Vote className="w-4 h-4" />}
                        >
                          {ms.voting.userVoted ? 'Đổi phiếu bầu' : 'Biểu quyết ngay'}
                        </Button>
                      </div>
                    )}
                  </div>
                )}

                {/* Release Tx Details (if released) */}
                {isReleased && ms.releaseTxHash && (
                  <div className="flex items-center justify-between p-3 bg-emerald-50/50 dark:bg-emerald-950/20 rounded-xl border border-emerald-200/60 dark:border-emerald-900/40 text-xs">
                    <span className="text-emerald-800 dark:text-emerald-300 font-medium flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                      <span>Đã giải ngân {formatUSDC(ms.amountUSDC)} Mock USDC thành công vào ngày {ms.releasedAt}</span>
                    </span>
                    <a
                      href={getExplorerUrl(ms.releaseTxHash, 'tx')}
                      target="_blank"
                      rel="noreferrer"
                      className="font-mono text-teal-700 dark:text-teal-400 hover:underline flex items-center gap-1"
                    >
                      <span>Demo Tx: {truncateTxHash(ms.releaseTxHash)}</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Vote Modal */}
      {selectedMilestoneForVote && (
        <VoteModal
          isOpen={Boolean(selectedMilestoneForVote)}
          onClose={() => setSelectedMilestoneForVote(null)}
          project={project}
          milestone={selectedMilestoneForVote}
        />
      )}
    </div>
  );
};
