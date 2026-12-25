import React from 'react';
import {ProjectVisual} from '../../components/ui/ProjectVisual';
import { Link } from 'react-router-dom';
import { Project } from '../../types';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { ProgressBar } from '../../components/ui/ProgressBar';
import { formatUSDC, calculatePercentage, truncateAddress } from '../../utils/format';
import { Users, Clock, ShieldCheck, ArrowRight } from 'lucide-react';
import {categoryLabel} from './demoText';
import {messages} from '../../i18n';

const t = () => messages('sepolia').projectCard;

interface ProjectCardProps {
  project: Project;
}

export const ProjectCard: React.FC<ProjectCardProps> = ({ project }) => {
  const percentage = calculatePercentage(project.totalRaisedUSDC, project.fundingGoalUSDC);

  return (
    <article className="project-card group flex flex-col bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs hover:shadow-md transition-all duration-200 overflow-hidden h-full">
      {/* Cover Banner */}
      <div className="relative aspect-16/9 w-full bg-slate-100 dark:bg-slate-800 overflow-hidden shrink-0">
        <ProjectVisual id={project.id} state={project.status} category={categoryLabel(project.category)}/>

        {/* Status Badge overlay */}
        <div className="absolute top-3 right-3 shadow-xs">
          <StatusBadge status={project.status} size="sm" />
        </div>

        {/* Network testnet tag */}
        <div className="absolute bottom-3 left-3 bg-slate-900/80 backdrop-blur-xs text-[11px] font-sans tabular-nums text-slate-200 px-2 py-0.5 rounded-md border border-slate-700/50 flex items-center gap-1.5">
          <span className="w-1.5 h-1.5 rounded-full bg-teal-400" />
          <span>Demo · Sepolia</span>
        </div>
      </div>

      {/* Card Content */}
      <div className="project-card-content p-5 flex-1 flex flex-col">
        {/* Category & Founder metadata */}
        <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 mb-2">
          <span className="font-medium text-teal-700 dark:text-teal-400">{categoryLabel(project.category)}</span>
          <span className="text-[11px] whitespace-nowrap" title={project.founderName}>
            {t().demoWallet(truncateAddress(project.founderAddress, 4, 4))}
          </span>
        </div>

        {/* Title */}
        <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 group-hover:text-teal-600 dark:group-hover:text-teal-400 transition-colors line-clamp-2 mb-1.5">
          <Link to={`/projects/${project.id}`} className="tl-action tl-action--secondary tl-link tl-link--action">
            {project.title}
          </Link>
        </h3>

        {/* Short Description */}
        <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 line-clamp-2 leading-relaxed mb-4">
          {project.description}
        </p>

        {/* Financial & Progress */}
        <div className="mt-auto pt-3 border-t border-slate-100 dark:border-slate-800/80 space-y-3">
          <div className="space-y-1.5">
            <div className="flex justify-between items-baseline text-xs">
              <span className="text-slate-500 dark:text-slate-400">{t().raised}</span>
              <div className="font-sans font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                {formatUSDC(project.totalRaisedUSDC)}{' '}
                <span className="text-slate-400 font-normal">/ {formatUSDC(project.fundingGoalUSDC)} USDC</span>
              </div>
            </div>
            <ProgressBar percentage={percentage} size="sm" />
          </div>

          <div className="project-milestone-summary"><ShieldCheck size={14}/><span>{t().milestonesPaid(project.milestones.filter(m => m.status === 'RELEASED').length, project.milestones.length)}</span></div>

          {/* Contributors & Days Left */}
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 pt-1">
            <div className="flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
              <span>{t().backers(project.contributorsCount)}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
              <span>{project.daysRemaining > 0 ? t().daysLeft(project.daysRemaining) : t().ended}</span>
            </div>
          </div>

          <Link to={`/projects/${project.id}?tab=economics`} className="text-xs text-violet-500 dark:text-violet-300 hover:underline">{t().businessModel}</Link>

          {/* Action button */}
          <Link
            to={`/projects/${project.id}`}
            className="tl-action tl-action--secondary tl-link tl-link--cta w-full mt-2 inline-flex items-center justify-center gap-1.5 py-2 px-3 text-xs font-semibold rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 group-hover:bg-teal-600 group-hover:text-white dark:group-hover:bg-teal-600 transition-colors"
          >
            <span>{t().details}</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </article>
  );
};
