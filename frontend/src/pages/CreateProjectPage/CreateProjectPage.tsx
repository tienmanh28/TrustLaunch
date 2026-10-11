import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useWallet } from '../../features/wallet/WalletContext';
import { useProjects } from '../../features/projects/ProjectContext';
import { useToast } from '../../components/feedback/ToastContext';
import { Milestone, ProjectCategory } from '../../types';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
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
    tagline: 'Mạng lưới cung cấp dữ liệu khí hậu thời gian thực cho các smart contract bảo hiểm nông nghiệp.',
    detailedOverview: `Dự án phát triển mạng lưới node phi tập trung ghi nhận nhiệt độ, lượng mưa và hạn hán từ các trạm khí tượng tư nhân.
Dữ liệu được chuẩn hóa và cung cấp qua API on-chain Sepolia để tự động hóa việc chi trả bảo hiểm hạn hán cho nông dân.
Vốn huy động được khóa trong Escrow và chỉ giải ngân khi hoàn thành các node trạm đo thực địa.`,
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
        title: 'Cột mốc 1: Triển khai 10 trạm đo mẫu và smart contract Adapter',
        description: 'Lắp đặt 10 trạm thử nghiệm tại Đồng bằng sông Cửu Long và kết nối feed dữ liệu lên testnet.',
        deadline: '2026-10-25',
        releasePercentage: 35
      },
      {
        id: 'new-ms-2',
        title: 'Cột mốc 2: Xây dựng SDK cho các dApp bảo hiểm đối tác',
        description: 'Phát hành thư viện TypeScript và hợp đồng mẫu bảo hiểm nông nghiệp tự động giải ngân.',
        deadline: '2026-11-10',
        releasePercentage: 35
      },
      {
        id: 'new-ms-3',
        title: 'Cột mốc 3: Báo cáo kiểm toán dữ liệu và bàn giao mã nguồn mở',
        description: 'Kiểm toán độ trễ và tính xác thực dữ liệu từ viện khí tượng độc lập.',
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
      if (!formData.title.trim()) newErrors.title = 'Tên dự án không được để trống.';
      if (!formData.tagline.trim()) newErrors.tagline = 'Mô tả ngắn không được để trống.';
      if (formData.tagline.length < 20) newErrors.tagline = 'Mô tả ngắn cần ít nhất 20 ký tự.';
      if (!formData.detailedOverview.trim()) newErrors.detailedOverview = 'Mô tả chi tiết không được để trống.';
    }

    if (step === 2) {
      if (formData.fundingGoalUSDC <= 0) newErrors.fundingGoalUSDC = 'Mục tiêu gọi vốn phải lớn hơn 0.';
      if (!formData.startDate) newErrors.startDate = 'Vui lòng chọn ngày bắt đầu.';
      if (!formData.endDate) newErrors.endDate = 'Vui lòng chọn ngày kết thúc.';
      if (formData.startDate && formData.endDate && new Date(formData.endDate) <= new Date(formData.startDate)) {
        newErrors.endDate = 'Ngày kết thúc phải sau ngày bắt đầu.';
      }
      if (formData.minContributionUSDC <= 0) newErrors.minContributionUSDC = 'Mức đóng góp tối thiểu phải lớn hơn 0.';
      if (formData.maxContributionUSDC < formData.minContributionUSDC) {
        newErrors.maxContributionUSDC = 'Mức tối đa phải lớn hơn hoặc bằng mức tối thiểu.';
      }
    }

    if (step === 3) {
      if (formData.milestones.length === 0) {
        newErrors.milestones = 'Dự án cần ít nhất một cột mốc giải ngân.';
      }
      if (totalPercentage !== 100) {
        newErrors.milestonesTotal = `Tổng tỷ lệ các cột mốc phải bằng chính xác 100% (Hiện tại: ${totalPercentage}%).`;
      }
      formData.milestones.forEach((m, idx) => {
        if (!m.title.trim()) newErrors[`ms_title_${idx}`] = 'Tên cột mốc không được để trống.';
        if (!m.deadline) newErrors[`ms_deadline_${idx}`] = 'Cần chọn thời hạn hoàn thành.';
        if (m.releasePercentage <= 0) newErrors[`ms_percent_${idx}`] = 'Tỷ lệ giải ngân phải lớn hơn 0%.';
      });
    }

    if (step === 4) {
      if (!wallet.isConnected) newErrors.wallet = 'Bạn cần kết nối ví để ký giao dịch triển khai hợp đồng.';
      if (!wallet.isCorrectNetwork) newErrors.network = 'Vui lòng chuyển sang mạng Sepolia Testnet.';
      if (!formData.agreedTerms) newErrors.terms = 'Bạn cần đồng ý với điều khoản ký quỹ testnet.';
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
          title: `Cột mốc ${newOrder}: `,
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
        founderName: 'Nhà sáng lập (Bạn)',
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
        title: 'Triển khai chiến dịch thành công!',
        message: `Hợp đồng ký quỹ Escrow của ${formData.title} đã được tạo trên Sepolia.`,
        txHash: created.txHash
      });

      navigate(`/projects/${created.id}`);
    }, 1800);
  };

  const stepNames = [
    'Thông tin cơ bản',
    'Thiết lập gọi vốn',
    'Phân chia Milestones',
    'Kiểm tra & Triển khai'
  ];

  return (
    <div className="tl-page-surface max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-8">
      {/* Header */}
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-100">
          Khởi tạo chiến dịch gọi vốn Escrow
        </h1>
        <p className="mt-1 text-xs sm:text-sm text-slate-500 dark:text-slate-400">
          Thực hành gọi vốn theo từng cột mốc với dữ liệu mô phỏng trong trình duyệt.
        </p>
      </div>

      {/* Step Indicator */}
      <div className="p-4 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {stepNames.map((name, idx) => {
            const stepNum = idx + 1;
            const isDone = stepNum < currentStep;
            const isCurrent = stepNum === currentStep;

            return (
              <div
                key={stepNum}
                className={`flex items-center gap-2.5 p-2 rounded-xl transition-all ${
                  isCurrent
                    ? 'bg-teal-50 dark:bg-teal-950/60 text-teal-800 dark:text-teal-300 font-semibold'
                    : isDone
                    ? 'text-slate-500'
                    : 'text-slate-400 opacity-60'
                }`}
              >
                <div
                  className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${
                    isDone
                      ? 'bg-emerald-600 text-white'
                      : isCurrent
                      ? 'bg-teal-600 text-white'
                      : 'bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {isDone ? <Check className="w-3.5 h-3.5" /> : stepNum}
                </div>
                <span className="text-xs truncate">{name}</span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Form Container */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-6 sm:p-8 shadow-xs space-y-6">
        {/* Step 1: Basic Info */}
        {currentStep === 1 && (
          <div className="space-y-4">
            <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100 border-b border-slate-100 dark:border-slate-800 pb-3">
              Bước 1: Thông tin cơ bản dự án
            </h2>

            <Input
              label="Tên dự án"
              required
              value={formData.title}
              onChange={e => setFormData({ ...formData, title: e.target.value })}
              errorMessage={errors.title}
              placeholder="VD: OpenTrace Protocol"
            />

            <Input
              label="Mô tả ngắn gọn (Tagline)"
              required
              value={formData.tagline}
              onChange={e => setFormData({ ...formData, tagline: e.target.value })}
              errorMessage={errors.tagline}
              helperText="Tóm tắt giá trị cốt lõi của dự án trong 1-2 câu ngắn gọn."
            />

            <Select
              label="Danh mục dự án"
              required
              value={formData.category}
              onChange={e => setFormData({ ...formData, category: e.target.value as ProjectCategory })}
              options={[
                { value: 'Mã nguồn mở', label: 'Mã nguồn mở' },
                { value: 'DeSci & Môi trường', label: 'DeSci & Môi trường' },
                { value: 'Bảo mật & Quyền riêng tư', label: 'Bảo mật & Quyền riêng tư' },
                { value: 'Công cụ lập trình', label: 'Công cụ lập trình' },
                { value: 'Giáo dục & Xã hội', label: 'Giáo dục & Xã hội' },
                { value: 'Cơ sở hạ tầng Web3', label: 'Cơ sở hạ tầng Web3' }
              ]}
            />

            <Textarea
              label="Mô tả chi tiết & Kế hoạch sử dụng vốn"
              required
              rows={5}
              value={formData.detailedOverview}
              onChange={e => setFormData({ ...formData, detailedOverview: e.target.value })}
              errorMessage={errors.detailedOverview}
              helperText="Trình bày giải pháp kỹ thuật, lý do gọi vốn qua Escrow và cam kết minh bạch."
            />

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Input
                label="Website dự án"
                value={formData.websiteUrl}
                onChange={e => setFormData({ ...formData, websiteUrl: e.target.value })}
                placeholder="https://..."
              />
              <Input
                label="URL Ảnh bìa (Banner)"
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
              Bước 2: Thiết lập vòng gọi vốn
            </h2>

            <div className="p-3 bg-teal-50/60 dark:bg-teal-950/30 border border-teal-200/60 dark:border-teal-900/40 rounded-xl text-xs text-teal-900 dark:text-teal-200">
              <strong>Token thanh toán cố định:</strong> Mock USDC trên mạng Ethereum Sepolia Testnet. Toàn bộ tiền được khóa trong smart contract escrow và giải ngân theo từng cột mốc.
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Input
                label="Mục tiêu gọi vốn (Mock USDC)"
                type="number"
                required
                value={formData.fundingGoalUSDC}
                onChange={e => setFormData({ ...formData, fundingGoalUSDC: Number(e.target.value) })}
                errorMessage={errors.fundingGoalUSDC}
                rightAddon={<span className="text-xs font-sans tabular-nums font-bold text-slate-400">USDC</span>}
              />

              <Input
                label="Token thanh toán"
                disabled
                value="Mock USDC (Sepolia Testnet)"
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Input
                label="Ngày bắt đầu"
                type="date"
                required
                value={formData.startDate}
                onChange={e => setFormData({ ...formData, startDate: e.target.value })}
                errorMessage={errors.startDate}
              />

              <Input
                label="Ngày kết thúc"
                type="date"
                required
                value={formData.endDate}
                onChange={e => setFormData({ ...formData, endDate: e.target.value })}
                errorMessage={errors.endDate}
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Input
                label="Mức đóng góp tối thiểu (USDC)"
                type="number"
                value={formData.minContributionUSDC}
                onChange={e => setFormData({ ...formData, minContributionUSDC: Number(e.target.value) })}
                errorMessage={errors.minContributionUSDC}
              />

              <Input
                label="Mức đóng góp tối đa (USDC)"
                type="number"
                value={formData.maxContributionUSDC}
                onChange={e => setFormData({ ...formData, maxContributionUSDC: Number(e.target.value) })}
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
                  Bước 3: Thiết lập các Cột mốc (Milestones)
                </h2>
                <p className="text-xs text-slate-500">
                  Phần trăm giải ngân của tất cả các cột mốc bắt buộc phải có tổng đúng 100%.
                </p>
              </div>

              <Button
                variant="outline"
                size="sm"
                onClick={addMilestone}
                leftIcon={<Plus className="w-4 h-4" />}
              >
                Thêm cột mốc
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
                    Tổng tỷ lệ phân bổ:
                  </span>
                  <span className="text-base font-bold font-sans tabular-nums">
                    {totalPercentage}% / 100%
                  </span>
                </div>
              </div>

              <div className="text-xs font-medium">
                {totalPercentage === 100 && '✓ Hợp lệ để triển khai smart contract escrow.'}
                {totalPercentage < 100 && `Cần thêm ${remainingPercentage}% nữa để đạt 100%.`}
                {totalPercentage > 100 && `Đã vượt quá 100% (thừa ${totalPercentage - 100}%). Vui lòng giảm bớt.`}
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
                        Cột mốc #{index + 1}
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => moveMilestone(index, 'up')}
                          disabled={index === 0}
                          className="p-1 text-slate-400 hover:text-slate-700 disabled:opacity-30"
                          title="Di chuyển lên"
                        >
                          <ArrowUp className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveMilestone(index, 'down')}
                          disabled={index === formData.milestones.length - 1}
                          className="p-1 text-slate-400 hover:text-slate-700 disabled:opacity-30"
                          title="Di chuyển xuống"
                        >
                          <ArrowDown className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => removeMilestone(index)}
                          className="p-1 text-rose-500 hover:text-rose-700 ml-2"
                          title="Xóa cột mốc này"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    <Input
                      label="Tên cột mốc"
                      value={ms.title}
                      onChange={e => updateMilestone(index, 'title', e.target.value)}
                      placeholder="VD: Cột mốc 1: Hoàn thiện Smart Contract"
                      errorMessage={errors[`ms_title_${index}`]}
                    />

                    <Textarea
                      label="Mô tả kết quả bàn giao (Deliverables)"
                      rows={2}
                      value={ms.description}
                      onChange={e => updateMilestone(index, 'description', e.target.value)}
                      placeholder="Chi tiết sản phẩm, commit GitHub, bản thử nghiệm..."
                    />

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <Input
                        label="Hạn hoàn thành"
                        type="date"
                        value={ms.deadline}
                        onChange={e => updateMilestone(index, 'deadline', e.target.value)}
                        errorMessage={errors[`ms_deadline_${index}`]}
                      />

                      <Input
                        label="Tỷ lệ giải ngân (%)"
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
                          Số tiền tương ứng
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
              Bước 4: Xem lại & Kiểm tra điều kiện triển khai
            </h2>

            {/* Campaign Summary Card */}
            <div className="p-5 bg-slate-50 dark:bg-slate-800 rounded-xl border border-slate-200/80 dark:border-slate-700 space-y-3 text-xs text-slate-600 dark:text-slate-300">
              <div className="flex justify-between items-center pb-2 border-b border-slate-200/60 dark:border-slate-700">
                <span className="font-bold text-slate-900 dark:text-slate-100 text-sm">{formData.title}</span>
                <span className="bg-teal-100 dark:bg-teal-950 text-teal-800 dark:text-teal-300 px-2 py-0.5 rounded font-semibold">
                  {formData.category}
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <span className="text-slate-400 block">Mục tiêu:</span>
                  <span className="font-sans tabular-nums font-bold text-slate-900 dark:text-slate-100">{formatUSDC(formData.fundingGoalUSDC)} USDC</span>
                </div>
                <div>
                  <span className="text-slate-400 block">Thời hạn:</span>
                  <span>{formData.startDate} → {formData.endDate}</span>
                </div>
                <div>
                  <span className="text-slate-400 block">Số cột mốc:</span>
                  <span className="font-semibold">{formData.milestones.length} giai đoạn</span>
                </div>
                <div>
                  <span className="text-slate-400 block">Mạng triển khai:</span>
                  <span className="font-sans tabular-nums text-emerald-600 font-semibold">Sepolia Testnet</span>
                </div>
              </div>
            </div>

            {/* Verification Checklist */}
            <div className="space-y-3">
              <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                Checklist kiểm tra tính hợp lệ on-chain:
              </h3>

              <div className="space-y-2 text-xs">
                <div className="flex items-center gap-2 p-2.5 bg-slate-50 dark:bg-slate-800/50 rounded-lg">
                  {totalPercentage === 100 ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                  )}
                  <span>Tổng tỷ lệ giải ngân các cột mốc bằng 100% ({totalPercentage}%)</span>
                </div>

                <div className="flex items-center gap-2 p-2.5 bg-slate-50 dark:bg-slate-800/50 rounded-lg">
                  {formData.fundingGoalUSDC > 0 ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                  )}
                  <span>Mục tiêu gọi vốn lớn hơn 0 ({formatUSDC(formData.fundingGoalUSDC)} Mock USDC)</span>
                </div>

                <div className="flex items-center gap-2 p-2.5 bg-slate-50 dark:bg-slate-800/50 rounded-lg">
                  {wallet.isConnected ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                  )}
                  <span>Ví người khởi tạo đã kết nối ({wallet.isConnected ? wallet.address : 'Chưa kết nối'})</span>
                </div>

                <div className="flex items-center gap-2 p-2.5 bg-slate-50 dark:bg-slate-800/50 rounded-lg">
                  {wallet.isCorrectNetwork ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                  )}
                  <span>Mạng lưới Sepolia Testnet chuẩn xác ({wallet.network})</span>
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
                  Tôi hiểu rằng chiến dịch này được triển khai trên <strong>Ethereum Sepolia Testnet</strong> với mục đích minh họa kiến trúc Smart Contract Escrow. Tôi cam kết nộp bằng chứng nghiệm thu đầy đủ để người góp vốn biểu quyết mở khóa vốn theo từng cột mốc.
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
              Quay lại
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
              Tiếp tục
            </Button>
          ) : (
            <Button
              variant="primary"
              size="lg"
              onClick={handleLaunchCampaign}
              isLoading={isSubmitting}
              leftIcon={<ShieldCheck className="w-5 h-5" />}
            >
              Ký & Triển khai Escrow lên Sepolia
            </Button>
          )}
        </div>
      </div>
    </div>
  );
};
