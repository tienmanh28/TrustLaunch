import {CreateStepper} from '../../components/ui/CreateStepper';
import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useWallet } from '../../features/wallet/WalletContext';
import { useProjects } from '../../features/projects/ProjectContext';
import { useToast } from '../../components/feedback/ToastContext';
import { Milestone, ProjectCategory } from '../../types';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import {DemoAmountInput} from '../../features/projects/DemoAmountInput';
import {categoryLabel} from '../../features/projects/demoText';
import { Select } from '../../components/ui/Select';
import { Textarea } from '../../components/ui/Textarea';
import { formatUSDC } from '../../utils/format';
import { 
  ArrowRight, 
  ArrowLeft, 
  Check, 
  Plus, 
  Trash2, 
  AlertTriangle, 
  CheckCircle2, 
  Calendar, 
  Coins, 
  Layers, 
  ArrowUp, 
  ArrowDown,
  ExternalLink,
  ShieldCheck
} from 'lucide-react';
import {messages} from '../../i18n';

const t = () => messages('full').createProjectPage;

interface FormData {
  // Step 1
  title: string;
  tagline: string;
  detailedOverview: string;
  category: ProjectCategory;
  websiteUrl: string;
  logoUrl: string;
  bannerUrl: string;
  
  // Step 2
  fundingGoalUSDC: number;
  startDate: string;
  endDate: string;
  minContributionUSDC: number;
  maxContributionUSDC: number;
  
  // Step 3
  milestones: {
    id: string;
    title: string;
    description: string;
    deadline: string;
    releasePercentage: number;
  }[];

  // Step 4 Checklist
  agreedTerms: boolean;
}

export const CreateProjectPage: React.FC = () => {
  const navigate = useNavigate();
  const { wallet } = useWallet();
  const { createProject } = useProjects();
  const { addToast } = useToast();

  const [currentStep, setCurrentStep] = useState<number>(1);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const [formData, setFormData] = useState<FormData>({
    title: 'Decentralized Climate Data Oracle',
    tagline: t().exampleTagline,
    detailedOverview: t().exampleOverview,
    category: 'DeSci & Môi trường',
    websiteUrl: 'https://climate-oracle.demo',
    logoUrl: 'https://images.unsplash.com/photo-1532094349884-543bc11b234d?auto=format&fit=crop&w=200&q=80',
    bannerUrl: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=1200&q=80',

    fundingGoalUSDC: 15000,
    startDate: '2026-10-01',
    endDate: '2026-11-15',
    minContributionUSDC: 50,
    maxContributionUSDC: 3000,

    milestones: [
      {
        id: 'new-ms-1',
        title: t().exampleStep1,
        description: t().exampleStep1Description,
        deadline: '2026-10-25',
        releasePercentage: 35
      },
      {
        id: 'new-ms-2',
        title: t().exampleStep2,
        description: t().exampleStep2Description,
        deadline: '2026-11-10',
        releasePercentage: 35
      },
      {
        id: 'new-ms-3',
        title: t().exampleStep3,
        description: t().exampleStep3Description,
        deadline: '2026-11-30',
        releasePercentage: 30
      }
    ],

    agreedTerms: true
  });

  // Calculate total milestone percentage
  const totalPercentage = formData.milestones.reduce((sum, m) => sum + (Number(m.releasePercentage) || 0), 0);
  const remainingPercentage = 100 - totalPercentage;

  // Validation rules per step
  const validateStep = (step: number): boolean => {
    const newErrors: Record<string, string> = {};

    if (step === 1) {
      if (!formData.title.trim()) newErrors.title = t().titleRequired;
      if (!formData.tagline.trim()) newErrors.tagline = t().taglineRequired;
      if (formData.tagline.length < 20) newErrors.tagline = t().taglineTooShort;
      if (!formData.detailedOverview.trim()) newErrors.detailedOverview = t().overviewRequired;
    }

    if (step === 2) {
      if (formData.fundingGoalUSDC <= 0) newErrors.fundingGoalUSDC = t().goalPositive;
      if (!formData.startDate) newErrors.startDate = t().startRequired;
      if (!formData.endDate) newErrors.endDate = t().endRequired;
      if (formData.startDate && formData.endDate && new Date(formData.endDate) <= new Date(formData.startDate)) {
        newErrors.endDate = t().endAfterStart;
      }
      if (formData.minContributionUSDC <= 0) newErrors.minContributionUSDC = t().minimumPositive;
      if (formData.maxContributionUSDC < formData.minContributionUSDC) {
        newErrors.maxContributionUSDC = t().maximumAtLeastMinimum;
      }
    }

    if (step === 3) {
      if (formData.milestones.length === 0) {
        newErrors.milestones = t().milestoneRequired;
      }
      if (totalPercentage !== 100) {
        newErrors.milestonesTotal = t().totalMustBe100(totalPercentage);
      }
      formData.milestones.forEach((m, idx) => {
        if (!m.title.trim()) newErrors[`ms_title_${idx}`] = t().milestoneTitleRequired;
        if (!m.deadline) newErrors[`ms_deadline_${idx}`] = t().milestoneDeadlineRequired;
        if (m.releasePercentage <= 0) newErrors[`ms_percent_${idx}`] = t().percentPositive;
      });
    }

    if (step === 4) {
      if (!wallet.isConnected) newErrors.wallet = t().walletRequired;
      if (!wallet.isCorrectNetwork) newErrors.network = t().networkRequired;
      if (!formData.agreedTerms) newErrors.terms = t().termsRequired;
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleNext = () => {
    if (validateStep(currentStep)) {
      setCurrentStep(prev => Math.min(4, prev + 1));
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleBack = () => {
    setCurrentStep(prev => Math.max(1, prev - 1));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Milestone management
  const addMilestone = () => {
    const newOrder = formData.milestones.length + 1;
    const defaultPercent = Math.max(0, remainingPercentage);
    setFormData(prev => ({
      ...prev,
      milestones: [
        ...prev.milestones,
        {
          id: `new-ms-${Date.now()}`,
          title: t().newMilestoneTitle(newOrder),
          description: '',
          deadline: '',
          releasePercentage: defaultPercent
        }
      ]
    }));
  };

  const removeMilestone = (index: number) => {
    setFormData(prev => ({
      ...prev,
      milestones: prev.milestones.filter((_, i) => i !== index)
    }));
  };

  const moveMilestone = (index: number, direction: 'up' | 'down') => {
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= formData.milestones.length) return;

    const list = [...formData.milestones];
    const temp = list[index];
    list[index] = list[targetIndex];
    list[targetIndex] = temp;

    setFormData(prev => ({ ...prev, milestones: list }));
  };

  const updateMilestone = (index: number, field: string, value: any) => {
    setFormData(prev => ({
      ...prev,
      milestones: prev.milestones.map((m, i) => i === index ? { ...m, [field]: value } : m)
    }));
  };

  // Final Launch Execution
  const handleLaunchCampaign = () => {
    if (!validateStep(4)) return;

    setIsSubmitting(true);
    setTimeout(() => {
      setIsSubmitting(false);

      const formattedMilestones: Milestone[] = formData.milestones.map((m, idx) => ({
        id: `ms-${Date.now()}-${idx}`,
        order: idx + 1,
        title: m.title,
        description: m.description,
        deadline: m.deadline,
        releasePercentage: Number(m.releasePercentage),
        amountUSDC: Math.round(formData.fundingGoalUSDC * (Number(m.releasePercentage) / 100)),
        status: idx === 0 ? 'IN_PROGRESS' : 'NOT_STARTED'
      }));

      const created = createProject({
        title: formData.title,
        tagline: formData.tagline,
        description: formData.tagline,
        detailedOverview: formData.detailedOverview,
        category: formData.category,
        status: 'FUNDING',
        founderAddress: wallet.address,
        founderName: t().demoFounder,
        network: 'Sepolia',
        bannerUrl: formData.bannerUrl,
        logoUrl: formData.logoUrl,
        websiteUrl: formData.websiteUrl,
        fundingGoalUSDC: Number(formData.fundingGoalUSDC),
        minContributionUSDC: Number(formData.minContributionUSDC),
        maxContributionUSDC: Number(formData.maxContributionUSDC),
        startDate: formData.startDate,
        endDate: formData.endDate,
        milestones: formattedMilestones
      });

      addToast({
        type: 'success',
        title: t().createdTitle,
        message: t().createdMessage(formData.title),
        txHash: created.txHash
      });

      navigate(`/projects/${created.id}`);
    }, 1800);
  };

  const stepNames = [
    t().stepBasics,
    t().stepFunding,
    t().stepMilestones,
    t().stepReview
  ];

  return (
    <div className="tl-page-surface max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-8">
      {/* Header */}
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-100">
          {t().createSample}
        </h1>
        <p className="mt-1 text-xs sm:text-sm text-slate-500 dark:text-slate-400">
          {t().intro}
        </p>
      </div>

      <CreateStepper labels={stepNames} current={currentStep - 1} completed={index => index < currentStep - 1}/>

      {/* Form Container */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-6 sm:p-8 shadow-xs space-y-6">
        {/* Step 1: Basic Info */}
        {currentStep === 1 && (
          <div className="space-y-4">
            <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100 border-b border-slate-100 dark:border-slate-800 pb-3">
              {t().headingBasics}
            </h2>

            <Input
              label={t().titleLabel}
              required
              value={formData.title}
              onChange={e => setFormData({ ...formData, title: e.target.value })}
              errorMessage={errors.title}
              placeholder="VD: OpenTrace Protocol"
            />

            <Input
              label={t().taglineLabel}
              required
              value={formData.tagline}
              onChange={e => setFormData({ ...formData, tagline: e.target.value })}
              errorMessage={errors.tagline}
              helperText={t().taglineHelp}
            />

            <Select
              label={t().categoryLabel}
              required
              value={formData.category}
              onChange={e => setFormData({ ...formData, category: e.target.value as ProjectCategory })}
              options={[
                { value: 'Mã nguồn mở', label: categoryLabel('Mã nguồn mở') },
                { value: 'DeSci & Môi trường', label: categoryLabel('DeSci & Môi trường') },
                { value: 'Bảo mật & Quyền riêng tư', label: categoryLabel('Bảo mật & Quyền riêng tư') },
                { value: 'Công cụ lập trình', label: categoryLabel('Công cụ lập trình') },
                { value: 'Giáo dục & Xã hội', label: categoryLabel('Giáo dục & Xã hội') },
                { value: 'Cơ sở hạ tầng Web3', label: categoryLabel('Cơ sở hạ tầng Web3') }
              ]}
            />

            <Textarea
              label={t().overviewLabel}
              required
              rows={5}
              value={formData.detailedOverview}
              onChange={e => setFormData({ ...formData, detailedOverview: e.target.value })}
              errorMessage={errors.detailedOverview}
              helperText={t().overviewHelp}
            />

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Input
                label={t().websiteLabel}
                value={formData.websiteUrl}
                onChange={e => setFormData({ ...formData, websiteUrl: e.target.value })}
                placeholder="https://..."
              />
              <Input
                label={t().bannerLabel}
                value={formData.bannerUrl}
                onChange={e => setFormData({ ...formData, bannerUrl: e.target.value })}
                placeholder="https://..."
              />
            </div>
          </div>
        )}

        {/* Step 2: Funding Terms */}
        {currentStep === 2 && (
          <div className="space-y-4">
            <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100 border-b border-slate-100 dark:border-slate-800 pb-3">
              {t().headingFunding}
            </h2>

            <div className="p-3 bg-teal-50/60 dark:bg-teal-950/30 border border-teal-200/60 dark:border-teal-900/40 rounded-xl text-xs text-teal-900 dark:text-teal-200">
              {t().demoNote}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <DemoAmountInput
                label={t().goalLabel}
                required
                value={formData.fundingGoalUSDC}
                onAmount={value => setFormData({ ...formData, fundingGoalUSDC: value })}
                errorMessage={errors.fundingGoalUSDC}
                rightAddon={<span className="text-xs font-sans tabular-nums font-bold text-slate-400">USDC</span>}
              />

              <Input
                label={t().tokenLabel}
                disabled
                value={t().tokenValue}
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Input
                label={t().startLabel}
                type="date"
                required
                value={formData.startDate}
                onChange={e => setFormData({ ...formData, startDate: e.target.value })}
                errorMessage={errors.startDate}
              />

              <Input
                label={t().endLabel}
                type="date"
                required
                value={formData.endDate}
                onChange={e => setFormData({ ...formData, endDate: e.target.value })}
                errorMessage={errors.endDate}
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <DemoAmountInput
                label={t().minimumLabel}
                value={formData.minContributionUSDC}
                onAmount={value => setFormData({ ...formData, minContributionUSDC: value })}
                errorMessage={errors.minContributionUSDC}
              />

              <DemoAmountInput
                label={t().maximumLabel}
                value={formData.maxContributionUSDC}
                onAmount={value => setFormData({ ...formData, maxContributionUSDC: value })}
                errorMessage={errors.maxContributionUSDC}
              />
            </div>
          </div>
        )}

        {/* Step 3: Milestones & % Calculator */}
        {currentStep === 3 && (
          <div className="space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3">
              <div>
                <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                  {t().headingMilestones}
                </h2>
                <p className="text-xs text-slate-500">
                  {t().milestonesIntro}
                </p>
              </div>

              <Button
                variant="outline"
                size="sm"
                onClick={addMilestone}
                leftIcon={<Plus className="w-4 h-4" />}
              >
                {t().addMilestone}
              </Button>
            </div>

            {/* Percentage Visual Counter */}
            <div className={`p-4 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
              totalPercentage === 100
                ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-900/60 text-emerald-900 dark:text-emerald-200'
                : totalPercentage > 100
                ? 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-900/60 text-rose-900 dark:text-rose-200'
                : 'bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-900/60 text-amber-900 dark:text-amber-200'
            }`}>
              <div className="flex items-center gap-2">
                {totalPercentage === 100 ? (
                  <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                ) : (
                  <AlertTriangle className="w-5 h-5 text-amber-600" />
                )}
                <div>
                  <span className="text-xs font-semibold uppercase tracking-wider block">
                    {t().totalLabel}
                  </span>
                  <span className="text-base font-bold font-sans tabular-nums">
                    {totalPercentage}% / 100%
                  </span>
                </div>
              </div>

              <div className="text-xs font-medium">
                {totalPercentage === 100 && t().totalComplete}
                {totalPercentage < 100 && t().totalMissing(remainingPercentage)}
                {totalPercentage > 100 && t().totalOver(totalPercentage - 100)}
              </div>
            </div>

            {errors.milestonesTotal && (
              <p className="text-xs text-rose-600 font-semibold">{errors.milestonesTotal}</p>
            )}

            {/* Milestones List */}
            <div className="space-y-4">
              {formData.milestones.map((ms, index) => {
                const equivalentUSDC = Math.round(formData.fundingGoalUSDC * (Number(ms.releasePercentage) / 100));

                return (
                  <div
                    key={ms.id}
                    className="p-5 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200/80 dark:border-slate-700 space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-sans tabular-nums font-bold text-slate-500 uppercase tracking-wider">
                        {t().milestoneNumber(index + 1)}
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => moveMilestone(index, 'up')}
                          disabled={index === 0}
                          className="p-1 text-slate-400 hover:text-slate-700 disabled:opacity-30"
                          title={t().moveUp}
                        >
                          <ArrowUp className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveMilestone(index, 'down')}
                          disabled={index === formData.milestones.length - 1}
                          className="p-1 text-slate-400 hover:text-slate-700 disabled:opacity-30"
                          title={t().moveDown}
                        >
                          <ArrowDown className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => removeMilestone(index)}
                          className="p-1 text-rose-500 hover:text-rose-700 ml-2"
                          title={t().removeMilestone}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    <Input
                      label={t().milestoneTitleLabel}
                      value={ms.title}
                      onChange={e => updateMilestone(index, 'title', e.target.value)}
                      placeholder={t().milestoneTitlePlaceholder}
                      errorMessage={errors[`ms_title_${index}`]}
                    />

                    <Textarea
                      label={t().deliverableLabel}
                      rows={2}
                      value={ms.description}
                      onChange={e => updateMilestone(index, 'description', e.target.value)}
                      placeholder={t().deliverablePlaceholder}
                    />

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <Input
                        label={t().deadlineLabel}
                        type="date"
                        value={ms.deadline}
                        onChange={e => updateMilestone(index, 'deadline', e.target.value)}
                        errorMessage={errors[`ms_deadline_${index}`]}
                      />

                      <Input
                        label={t().percentLabel}
                        type="number"
                        min={1}
                        max={100}
                        value={ms.releasePercentage}
                        onChange={e => updateMilestone(index, 'releasePercentage', Number(e.target.value))}
                        errorMessage={errors[`ms_percent_${index}`]}
                        rightAddon={<span className="text-xs font-sans tabular-nums font-bold text-slate-400">%</span>}
                      />

                      <div className="w-full">
                        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                          {t().equivalentAmount}
                        </label>
                        <div className="py-2.5 px-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-sans tabular-nums font-semibold text-teal-700 dark:text-teal-400">
                          {formatUSDC(equivalentUSDC)} USDC
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Step 4: Review & Launch Checklist */}
        {currentStep === 4 && (
          <div className="space-y-6">
            <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100 border-b border-slate-100 dark:border-slate-800 pb-3">
              {t().headingReview}
            </h2>

            {/* Campaign Summary Card */}
            <div className="p-5 bg-slate-50 dark:bg-slate-800 rounded-xl border border-slate-200/80 dark:border-slate-700 space-y-3 text-xs text-slate-600 dark:text-slate-300">
              <div className="flex justify-between items-center pb-2 border-b border-slate-200/60 dark:border-slate-700">
                <span className="font-bold text-slate-900 dark:text-slate-100 text-sm">{formData.title}</span>
                <span className="bg-teal-100 dark:bg-teal-950 text-teal-800 dark:text-teal-300 px-2 py-0.5 rounded font-semibold">
                  {categoryLabel(formData.category)}
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <span className="text-slate-400 block">{t().goalSummary}</span>
                  <span className="font-sans tabular-nums font-bold text-slate-900 dark:text-slate-100">{formatUSDC(formData.fundingGoalUSDC)} USDC</span>
                </div>
                <div>
                  <span className="text-slate-400 block">{t().periodSummary}</span>
                  <span>{formData.startDate} → {formData.endDate}</span>
                </div>
                <div>
                  <span className="text-slate-400 block">{t().milestoneCountSummary}</span>
                  <span className="font-semibold">{t().milestoneCount(formData.milestones.length)}</span>
                </div>
                <div>
                  <span className="text-slate-400 block">{t().networkSummary}</span>
                  <span className="font-sans tabular-nums text-emerald-600 font-semibold">Sepolia Testnet</span>
                </div>
              </div>
            </div>

            {/* Verification Checklist */}
            <div className="space-y-3">
              <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                {t().checklistTitle}
              </h3>

              <div className="space-y-2 text-xs">
                <div className="flex items-center gap-2 p-2.5 bg-slate-50 dark:bg-slate-800/50 rounded-lg">
                  {totalPercentage === 100 ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                  )}
                  <span>{t().checkTotal(totalPercentage)}</span>
                </div>

                <div className="flex items-center gap-2 p-2.5 bg-slate-50 dark:bg-slate-800/50 rounded-lg">
                  {formData.fundingGoalUSDC > 0 ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                  )}
                  <span>{t().checkGoal(formatUSDC(formData.fundingGoalUSDC))}</span>
                </div>

                <div className="flex items-center gap-2 p-2.5 bg-slate-50 dark:bg-slate-800/50 rounded-lg">
                  {wallet.isConnected ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                  )}
                  <span>{t().checkWallet(wallet.isConnected ? t().simulatedAddress(wallet.address) : t().notConnected)}</span>
                </div>

                <div className="flex items-center gap-2 p-2.5 bg-slate-50 dark:bg-slate-800/50 rounded-lg">
                  {wallet.isCorrectNetwork ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                  )}
                  <span>{t().checkNetwork(wallet.network)}</span>
                </div>
              </div>
            </div>

            {/* Terms checkbox */}
            <div className="pt-2">
              <label className="flex items-start gap-2.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={formData.agreedTerms}
                  onChange={e => setFormData({ ...formData, agreedTerms: e.target.checked })}
                  className="mt-0.5 rounded border-slate-300 text-teal-600 focus:ring-teal-500 cursor-pointer"
                />
                <span className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  {t().terms}
                </span>
              </label>
              {errors.terms && (
                <p className="text-xs text-rose-600 mt-1">{errors.terms}</p>
              )}
            </div>
          </div>
        )}

        {/* Action Controls between steps */}
        <div className="flex items-center justify-between pt-4 border-t border-slate-100 dark:border-slate-800">
          {currentStep > 1 ? (
            <Button
              variant="outline"
              size="md"
              onClick={handleBack}
              leftIcon={<ArrowLeft className="w-4 h-4" />}
            >
              {t().back}
            </Button>
          ) : (
            <div />
          )}

          {currentStep < 4 ? (
            <Button
              variant="primary"
              size="md"
              onClick={handleNext}
              rightIcon={<ArrowRight className="w-4 h-4" />}
            >
              {t().next}
            </Button>
          ) : (
            <Button
              variant="primary"
              size="lg"
              onClick={handleLaunchCampaign}
              isLoading={isSubmitting}
              leftIcon={<ShieldCheck className="w-5 h-5" />}
            >
              {t().createSample}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
};
