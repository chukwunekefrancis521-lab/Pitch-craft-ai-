import React, { useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  ClipboardList,
  Copy,
  FileText,
  Mail,
  Pencil,
  Printer,
  RotateCcw,
  Save,
  Sparkles,
  Wand2,
} from 'lucide-react';
import {
  FORMAT_LABELS,
  SAMPLE_BRIEFS,
  buildMarkdownExport,
  buildScopeMarkdownExport,
  calculateTotalInvestment,
  formatCurrency,
} from '../data/presets';
import { auth } from '../lib/firebase';
import {
  FreelancerProfile,
  GeneratedProposalContent,
  OneDoshPayoutAccount,
  PitchFormat,
  PitchTone,
  PlanTier,
  PricingModel,
  ProposalInput,
} from '../types/proposal';

interface ProposalStudioProps {
  input: ProposalInput;
  setInput: React.Dispatch<React.SetStateAction<ProposalInput>>;
  profile: FreelancerProfile;
  oneDoshAccount?: OneDoshPayoutAccount | null;
  generated: GeneratedProposalContent | null;
  setGenerated: React.Dispatch<React.SetStateAction<GeneratedProposalContent | null>>;
  activeSavedId: string | null;
  creditsRemaining: number;
  planTier: PlanTier;
  onAfterGenerate: (
    content: GeneratedProposalContent,
    currentInput: ProposalInput
  ) => Promise<void>;
  onSaveProposal: (content: GeneratedProposalContent) => Promise<void>;
  onOpenProfile: () => void;
  onOpenUpgradeModal: () => void;
}

type WorkbenchTab = 'proposal' | 'scope' | 'follow_ups';

const FORMAT_OPTIONS: { value: PitchFormat; label: string }[] = [
  { value: 'proposal', label: 'Full Proposal' },
  { value: 'scope', label: 'Project Scope' },
  { value: 'job_bid', label: 'Upwork / Job Bid' },
  { value: 'cold_email', label: 'LinkedIn / Cold Pitch' },
  { value: 'follow_up', label: 'Follow-Up' },
];

const TONE_DROPDOWN_OPTIONS: { value: PitchTone; label: string }[] = [
  { value: 'direct', label: 'Direct & Confident' },
  { value: 'consultative', label: 'Consultative & Expert' },
  { value: 'short_punchy', label: 'Short & Punchy' },
];

const PRICING_OPTIONS: { value: PricingModel; label: string }[] = [
  { value: 'milestone', label: 'Milestone-Based' },
  { value: 'fixed', label: 'Fixed Project' },
  { value: 'retainer', label: 'Monthly Retainer' },
  { value: 'hourly', label: 'Hourly Estimate' },
];

const QUICK_REFINEMENTS = [
  {
    label: 'Make Shorter',
    instruction: 'Condense all sections by ~30% while keeping concrete deliverables and pricing intact.',
  },
  {
    label: 'Sharpen ROI',
    instruction: 'Strengthen business outcomes and measurable ROI framing throughout the summary and deliverables.',
  },
  {
    label: 'Tighten Scope Guardrails',
    instruction: 'Make out-of-scope exclusions and client responsibilities stricter to prevent scope creep.',
  },
  {
    label: 'Add Discovery Phase',
    instruction: 'Include a structured Phase 0 / Discovery & Audit milestone before core execution.',
  },
];

export const ProposalStudio: React.FC<ProposalStudioProps> = ({
  input,
  setInput,
  profile,
  oneDoshAccount,
  generated,
  setGenerated,
  activeSavedId,
  creditsRemaining,
  planTier,
  onAfterGenerate,
  onSaveProposal,
  onOpenProfile,
  onOpenUpgradeModal,
}) => {
  const [isGenerating, setIsGenerating] = useState(false);
  const [isRefining, setIsRefining] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [showOptionalFields, setShowOptionalFields] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [customRefineText, setCustomRefineText] = useState('');
  const [viewMode, setViewMode] = useState<WorkbenchTab>('proposal');
  const [proposalPlainMode, setProposalPlainMode] = useState(false);
  const [selectedSubjectIdx, setSelectedSubjectIdx] = useState(0);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);

  const outOfCredits = creditsRemaining <= 0 && planTier === 'free';

  const triggerCopyFeedback = (id: string) => {
    setCopiedId(id);
    setTimeout(() => {
      setCopiedId((current) => (current === id ? null : current));
    }, 1800);
  };

  const handleLoadSample = (presetId: string) => {
    const preset = SAMPLE_BRIEFS.find((p) => p.id === presetId);
    if (!preset) return;
    setInput((prev) => ({
      ...prev,
      format: preset.format,
      clientName: preset.clientName,
      companyName: preset.companyName,
      projectTitle: preset.projectTitle,
      pricingModel: preset.pricingModel,
      targetBudget: preset.targetBudget,
      timeline: preset.timeline,
      tone: preset.tone === 'executive' ? 'direct' : preset.tone,
      briefText: preset.briefText,
      customAngle: preset.customAngle,
    }));
    setErrorMessage(null);
  };

  const handleGenerate = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (outOfCredits) {
      onOpenUpgradeModal();
      return;
    }
    if (!input.briefText.trim()) {
      setErrorMessage('Paste a client job description before generating.');
      return;
    }

    setErrorMessage(null);
    setIsGenerating(true);

    try {
      const idToken = await auth.currentUser?.getIdToken();
      if (!idToken) {
        throw new Error('Please sign in again before generating a proposal.');
      }

      const response = await fetch('/api/proposals/generate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({ input, profile }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Failed to generate proposal.');
      }

      const generatedContent = data.proposal as GeneratedProposalContent;
      setGenerated(generatedContent);
      setSelectedSubjectIdx(0);
      if (input.format === 'scope') {
        setViewMode('scope');
        setProposalPlainMode(false);
      } else if (input.format === 'follow_up') {
        setViewMode('follow_ups');
        setProposalPlainMode(false);
      } else {
        setViewMode('proposal');
        setProposalPlainMode(input.format === 'cold_email');
      }

      await onAfterGenerate(generatedContent, input);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to generate proposal.');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleRefine = async (instruction: string) => {
    if (outOfCredits) {
      onOpenUpgradeModal();
      return;
    }
    if (!generated || !instruction.trim() || isRefining) return;

    setErrorMessage(null);
    setIsRefining(true);

    try {
      const idToken = await auth.currentUser?.getIdToken();
      if (!idToken) {
        throw new Error('Please sign in again before refining a proposal.');
      }

      const response = await fetch('/api/proposals/refine', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          currentContent: generated,
          instruction,
          input,
          profile,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Failed to refine proposal.');
      }

      setGenerated(data.proposal);
      setCustomRefineText('');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to refine proposal.');
    } finally {
      setIsRefining(false);
    }
  };

  const getCoverLetterText = () => {
    if (!generated) return '';
    return generated.fullFormattedText?.trim()
      ? generated.fullFormattedText
      : buildMarkdownExport(generated, input, profile);
  };

  const getScopeText = () => {
    if (!generated) return '';
    return buildScopeMarkdownExport(generated, input, profile);
  };

  const getFollowUpText = (index?: number) => {
    if (!generated) return '';
    const msgs = generated.followUpMessages || [];
    if (typeof index === 'number' && msgs[index]) {
      const m = msgs[index];
      return `Subject: ${m.subject}\n\n${m.body}`;
    }
    if (msgs[0]) {
      return `Subject: ${msgs[0].subject}\n\n${msgs[0].body}`;
    }
    return '';
  };

  const handleCopyActiveView = async () => {
    if (!generated) return;
    let textToCopy = '';
    if (viewMode === 'scope') {
      textToCopy = getScopeText();
    } else if (viewMode === 'follow_ups') {
      textToCopy = getFollowUpText(0);
    } else {
      textToCopy = getCoverLetterText();
    }

    await navigator.clipboard.writeText(textToCopy);
    triggerCopyFeedback('doc');
  };

  const handleCopyText = async (text: string, id: string) => {
    await navigator.clipboard.writeText(text);
    triggerCopyFeedback(id);
  };

  const handleSave = async () => {
    if (!generated || isSaving) return;
    setIsSaving(true);
    setErrorMessage(null);
    try {
      await onSaveProposal(generated);
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 2000);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to save proposal.');
    } finally {
      setIsSaving(false);
    }
  };

  const handlePrintScope = () => {
    if (outOfCredits) {
      onOpenUpgradeModal();
      return;
    }
    if (viewMode !== 'scope') {
      setViewMode('scope');
      setTimeout(() => window.print(), 80);
      return;
    }
    window.print();
  };

  const totalInvestment = calculateTotalInvestment(generated);
  const activeCurrency = input.currency || profile.currency || 'USD';
  const scopeDetails = generated?.scopeDetails;
  const pricingTiers = scopeDetails?.pricingTiers || [];
  const followUpMessages = generated?.followUpMessages || [];

  const dropdownToneValue: PitchTone =
    input.tone === 'direct' || input.tone === 'consultative' || input.tone === 'short_punchy'
      ? input.tone
      : 'consultative';

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left Column: New Proposal Generator */}
      <section className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 no-print">
        <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-100 dark:border-slate-800">
          <div className="min-w-0">
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              New Proposal Generator
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
              Using profile: {profile.full_name} · {profile.specialty_title}
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenProfile}
            className="text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
          >
            Edit Profile
          </button>
        </div>

        {/* Sample Preset Selector */}
        <div className="mt-4">
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <label
              htmlFor="sample-brief-select"
              className="text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              Try an Example Job Description
            </label>
            <button
              type="button"
              onClick={() => {
                setInput((prev) => ({
                  ...prev,
                  clientName: '',
                  companyName: '',
                  projectTitle: '',
                  briefText: '',
                  customAngle: '',
                }));
                setErrorMessage(null);
              }}
              className="inline-flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              Clear
            </button>
          </div>
          <select
            id="sample-brief-select"
            defaultValue=""
            onChange={(e) => {
              if (e.target.value) handleLoadSample(e.target.value);
            }}
            className="w-full h-10 px-3 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-600/20 focus:border-indigo-600"
          >
            <option value="" disabled>
              Load a sample Upwork / LinkedIn brief...
            </option>
            {SAMPLE_BRIEFS.map((preset) => (
              <option key={preset.id} value={preset.id}>
                {preset.label} ({preset.discipline})
              </option>
            ))}
          </select>
        </div>

        <form onSubmit={handleGenerate} className="mt-5 space-y-4">
          {/* Input 1: Job Title */}
          <div>
            <label
              htmlFor="project-title"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
            >
              Job Title
            </label>
            <input
              id="project-title"
              type="text"
              value={input.projectTitle}
              onChange={(e) => setInput((prev) => ({ ...prev, projectTitle: e.target.value }))}
              placeholder="e.g. Senior React Developer for SaaS Billing Flow"
              className="w-full h-10 px-3 text-sm border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-600/20 focus:border-indigo-600"
            />
          </div>

          {/* Input 2: Paste Client Job Description */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label
                htmlFor="brief-text"
                className="text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Paste Client Job Description
              </label>
              <span className="text-xs font-mono tabular-nums text-slate-400">
                {input.briefText.length} chars
              </span>
            </div>
            <textarea
              id="brief-text"
              rows={8}
              value={input.briefText}
              onChange={(e) => setInput((prev) => ({ ...prev, briefText: e.target.value }))}
              placeholder="Paste the full Upwork, Fiverr, LinkedIn, or RFP job description here..."
              className="w-full p-3 text-sm leading-relaxed border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-600/20 focus:border-indigo-600 resize-y"
            />
          </div>

          {/* Input 3: Tone Selector Dropdown */}
          <div>
            <label
              htmlFor="tone-select"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
            >
              Tone
            </label>
            <select
              id="tone-select"
              value={dropdownToneValue}
              onChange={(e) =>
                setInput((prev) => ({ ...prev, tone: e.target.value as PitchTone }))
              }
              className="w-full h-10 px-3 text-sm border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 bg-white dark:bg-slate-950 focus:outline-none focus:ring-2 focus:ring-indigo-600/20 focus:border-indigo-600"
            >
              {TONE_DROPDOWN_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          {/* Optional Client, Format & Pricing Drawer */}
          <div className="pt-1">
            <button
              type="button"
              onClick={() => setShowOptionalFields((prev) => !prev)}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
            >
              {showOptionalFields ? (
                <ChevronUp className="w-3.5 h-3.5" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5" />
              )}
              Client, Format &amp; Budget Options (Optional)
            </button>

            {showOptionalFields && (
              <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800 space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="client-name"
                      className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                    >
                      Client Contact
                    </label>
                    <input
                      id="client-name"
                      type="text"
                      value={input.clientName}
                      onChange={(e) => setInput((prev) => ({ ...prev, clientName: e.target.value }))}
                      placeholder="e.g. Hannah Park"
                      className="w-full h-9 px-3 text-xs border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-indigo-600"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="company-name"
                      className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                    >
                      Company / Brand
                    </label>
                    <input
                      id="company-name"
                      type="text"
                      value={input.companyName}
                      onChange={(e) =>
                        setInput((prev) => ({ ...prev, companyName: e.target.value }))
                      }
                      placeholder="e.g. Verve Commerce"
                      className="w-full h-9 px-3 text-xs border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-indigo-600"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="format-select"
                      className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                    >
                      Primary Format
                    </label>
                    <select
                      id="format-select"
                      value={input.format}
                      onChange={(e) =>
                        setInput((prev) => ({ ...prev, format: e.target.value as PitchFormat }))
                      }
                      className="w-full h-9 px-2.5 text-xs border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 bg-white dark:bg-slate-950 focus:outline-none focus:border-indigo-600"
                    >
                      {FORMAT_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label
                      htmlFor="pricing-model"
                      className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                    >
                      Pricing Model
                    </label>
                    <select
                      id="pricing-model"
                      value={input.pricingModel}
                      onChange={(e) =>
                        setInput((prev) => ({
                          ...prev,
                          pricingModel: e.target.value as PricingModel,
                        }))
                      }
                      className="w-full h-9 px-2.5 text-xs border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 bg-white dark:bg-slate-950 focus:outline-none focus:border-indigo-600"
                    >
                      {PRICING_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="target-budget"
                      className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                    >
                      Target Fee ({activeCurrency})
                    </label>
                    <input
                      id="target-budget"
                      type="text"
                      value={input.targetBudget}
                      onChange={(e) =>
                        setInput((prev) => ({ ...prev, targetBudget: e.target.value }))
                      }
                      placeholder="e.g. 6500"
                      className="w-full h-9 px-3 text-xs font-mono tabular-nums border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-indigo-600"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="timeline-input"
                      className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                    >
                      Timeline
                    </label>
                    <input
                      id="timeline-input"
                      type="text"
                      value={input.timeline}
                      onChange={(e) => setInput((prev) => ({ ...prev, timeline: e.target.value }))}
                      placeholder="e.g. 4 weeks"
                      className="w-full h-9 px-3 text-xs border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-indigo-600"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="custom-angle"
                    className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                  >
                    Specific Angle to Emphasize
                  </label>
                  <input
                    id="custom-angle"
                    type="text"
                    value={input.customAngle}
                    onChange={(e) => setInput((prev) => ({ ...prev, customAngle: e.target.value }))}
                    placeholder="e.g. Available to start Monday, fintech experience"
                    className="w-full h-9 px-3 text-xs border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-indigo-600"
                  />
                </div>
              </div>
            )}
          </div>

          {outOfCredits && (
            <div
              role="status"
              className="p-3.5 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 space-y-2.5"
            >
              <p className="text-xs text-amber-900 dark:text-amber-200 leading-relaxed">
                You have 0 credits remaining on the Free plan. Upgrade to Pro for unlimited
                proposals, structured scopes, and follow-ups.
              </p>
              <button
                type="button"
                onClick={onOpenUpgradeModal}
                className="w-full h-9 px-3 bg-indigo-600 hover:bg-indigo-700 dark:bg-indigo-500 dark:hover:bg-indigo-400 text-white text-xs font-medium rounded-lg transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                Upgrade to Pro
              </button>
            </div>
          )}

          {errorMessage && (
            <div
              role="alert"
              className="p-3 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-xs text-red-800 dark:text-red-300 leading-relaxed"
            >
              {errorMessage}
            </div>
          )}

          <button
            type="submit"
            disabled={isGenerating || outOfCredits}
            className="w-full h-11 px-4 bg-indigo-600 hover:bg-indigo-700 dark:bg-indigo-500 dark:hover:bg-indigo-400 disabled:bg-slate-200 dark:disabled:bg-slate-800 disabled:text-slate-500 text-white text-sm font-medium rounded-lg transition-colors inline-flex items-center justify-center gap-2 cursor-pointer disabled:cursor-not-allowed whitespace-nowrap"
          >
            <Wand2 className="w-4 h-4" />
            {isGenerating ? 'Generating Winning Proposal...' : 'Generate Winning Proposal'}
          </button>
        </form>
      </section>

      {/* Right Column: Live Document Workbench */}
      <section className="lg:col-span-7 space-y-4">
        {generated && !isGenerating && (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3 no-print">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="inline-flex items-center p-1 bg-slate-100 dark:bg-slate-800 rounded-lg overflow-x-auto max-w-full">
                <button
                  type="button"
                  onClick={() => setViewMode('proposal')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    viewMode === 'proposal'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <FileText className="w-3.5 h-3.5" />
                  Winning Cover Letter
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('scope')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    viewMode === 'scope'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <ClipboardList className="w-3.5 h-3.5" />
                  Scope of Work &amp; Milestones
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('follow_ups')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    viewMode === 'follow_ups'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <Mail className="w-3.5 h-3.5" />
                  3-Day Follow-Up Script
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleSave()}
                  disabled={isSaving}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {savedNotice ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                      Saved
                    </>
                  ) : (
                    <>
                      <Save className="w-3.5 h-3.5" />
                      {activeSavedId ? 'Update Saved' : 'Save Proposal'}
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => void handleCopyActiveView()}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {copiedId === 'doc' ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      Copy Text
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={handlePrintScope}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-slate-900 dark:bg-indigo-500 hover:bg-slate-800 dark:hover:bg-indigo-400 text-white rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  Print / Save as PDF
                </button>
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400 mr-1">
                  Quick Refine:
                </span>
                {QUICK_REFINEMENTS.map((item) => (
                  <button
                    key={item.label}
                    type="button"
                    disabled={isRefining}
                    onClick={() => void handleRefine(item.instruction)}
                    className="px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-50 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {item.label}
                  </button>
                ))}
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={customRefineText}
                  onChange={(e) => setCustomRefineText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      void handleRefine(customRefineText);
                    }
                  }}
                  placeholder="Ask PitchCraft AI to adjust (e.g. 'Exclude backend hosting setup from scope')..."
                  className="flex-1 h-9 px-3 text-xs border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-600/20 focus:border-indigo-600"
                />
                <button
                  type="button"
                  disabled={isRefining || !customRefineText.trim()}
                  onClick={() => void handleRefine(customRefineText)}
                  className="px-3.5 h-9 text-xs font-medium bg-indigo-600 hover:bg-indigo-700 dark:bg-indigo-500 dark:hover:bg-indigo-400 disabled:bg-slate-200 dark:disabled:bg-slate-800 disabled:text-slate-500 text-white rounded-lg transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  {isRefining ? 'Refining...' : 'Apply Edit'}
                </button>
              </div>
            </div>
          </div>
        )}

        {isGenerating && (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-8 lg:p-10 space-y-6 animate-pulse">
            <div className="space-y-3 pb-6 border-b border-slate-100 dark:border-slate-800">
              <div className="h-3 w-48 bg-slate-200 dark:bg-slate-800 rounded" />
              <div className="h-7 w-3/4 bg-slate-200 dark:bg-slate-800 rounded" />
            </div>
            <div className="space-y-2.5">
              <div className="h-3.5 w-full bg-slate-100 dark:bg-slate-800/70 rounded" />
              <div className="h-3.5 w-11/12 bg-slate-100 dark:bg-slate-800/70 rounded" />
              <div className="h-3.5 w-4/5 bg-slate-100 dark:bg-slate-800/70 rounded" />
            </div>
            <div className="space-y-3 pt-4">
              <div className="h-4 w-40 bg-slate-200 dark:bg-slate-800 rounded" />
              <div className="h-10 w-full bg-slate-100 dark:bg-slate-800/70 rounded" />
              <div className="h-10 w-full bg-slate-100 dark:bg-slate-800/70 rounded" />
              <div className="h-10 w-full bg-slate-100 dark:bg-slate-800/70 rounded" />
            </div>
          </div>
        )}

        {!generated && !isGenerating && (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-10 lg:p-12 text-center">
            <div className="max-w-md mx-auto space-y-4">
              <div className="w-11 h-11 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center mx-auto">
                <FileText className="w-5 h-5" />
              </div>
              <h3 className="text-xl font-semibold text-slate-900 dark:text-white text-balance">
                Turn any job description into a winning proposal
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                Enter the Job Title, paste the client&apos;s job description, and select your tone.
                PitchCraft AI outputs your proposal, structured project scope, and 3-step follow-up
                messages in one package.
              </p>
              <div className="pt-2 flex flex-wrap items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={() => handleLoadSample('saas-checkout')}
                  className="px-4 py-2 text-xs font-medium bg-indigo-600 hover:bg-indigo-700 dark:bg-indigo-500 dark:hover:bg-indigo-400 text-white rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Load SaaS Proposal Example
                </button>
                <button
                  type="button"
                  onClick={() => handleLoadSample('upwork-analytics')}
                  className="px-4 py-2 text-xs font-medium border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Load Upwork Bid Example
                </button>
              </div>
            </div>
          </div>
        )}

        {generated && !isGenerating && (
          <article className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-8 lg:p-10 print-only-sheet relative">
            {isRefining && (
              <div className="mb-4 px-3 py-2 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-800 text-xs font-medium text-indigo-800 dark:text-indigo-200 no-print">
                Applying your refinement across proposal, scope, and follow-ups...
              </div>
            )}

            <header className="pb-6 border-b border-slate-200 dark:border-slate-800">
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400 mb-2">
                <span>
                  {viewMode === 'scope'
                    ? 'Scope of Work & Milestones'
                    : viewMode === 'follow_ups'
                      ? '3-Day Follow-Up Script'
                      : `Winning Cover Letter · ${FORMAT_LABELS[input.format]}`}
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  Prepared for {input.clientName || 'Client Team'}
                  {input.companyName ? ` (${input.companyName})` : ''}
                </span>
                <span aria-hidden="true">·</span>
                <span>By {profile.full_name}</span>
                {input.timeline && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{input.timeline}</span>
                  </>
                )}
              </div>
              <h1 className="text-2xl sm:text-[26px] font-semibold text-slate-900 dark:text-white tracking-tight text-balance">
                {generated.title}
              </h1>
            </header>

            {viewMode === 'proposal' && (
              <>
                <div className="py-4 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 no-print">
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    Combined <span className="font-medium text-slate-700 dark:text-slate-200">{profile.full_name}</span>&apos;s profile ·{' '}
                    <span className="font-medium text-slate-700 dark:text-slate-200">
                      {TONE_DROPDOWN_OPTIONS.find((t) => t.value === dropdownToneValue)?.label}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="inline-flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-0.5 rounded-lg">
                      <button
                        type="button"
                        onClick={() => setProposalPlainMode(false)}
                        className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                          !proposalPlainMode
                            ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                            : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                        }`}
                      >
                        Formatted
                      </button>
                      <button
                        type="button"
                        onClick={() => setProposalPlainMode(true)}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                          proposalPlainMode
                            ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                            : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                        }`}
                      >
                        <Pencil className="w-3 h-3" />
                        Edit Text
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleCopyText(getCoverLetterText(), 'tab-cover')}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {copiedId === 'tab-cover' ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                          Copied
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          Copy Text
                        </>
                      )}
                    </button>
                  </div>
                </div>

                {proposalPlainMode ? (
                  <div className="pt-6 space-y-3">
                    <div className="flex items-center justify-between">
                      <label
                        htmlFor="plain-editor"
                        className="text-xs font-medium text-slate-600 dark:text-slate-300"
                      >
                        Ready-to-Send Cover Letter (editable)
                      </label>
                      <span className="text-xs font-mono tabular-nums text-slate-400">
                        {generated.fullFormattedText.split(/\s+/).filter(Boolean).length} words
                      </span>
                    </div>
                    <textarea
                      id="plain-editor"
                      rows={18}
                      value={generated.fullFormattedText}
                      onChange={(e) =>
                        setGenerated((prev) =>
                          prev ? { ...prev, fullFormattedText: e.target.value } : prev
                        )
                      }
                      className="w-full p-4 text-[15px] leading-relaxed border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 rounded-lg text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-600/20 focus:border-indigo-600"
                    />
                  </div>
                ) : (
                  <>
                    {generated.subjectLines && generated.subjectLines.length > 0 && (
                      <div className="py-5 border-b border-slate-100 dark:border-slate-800 no-print">
                        <div className="flex items-center justify-between gap-2 mb-2.5">
                          <h2 className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                            Subject Line &amp; Opening Hook Options (click to copy)
                          </h2>
                          {copiedId === 'subject' && (
                            <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
                              Copied
                            </span>
                          )}
                        </div>
                        <div className="space-y-1.5">
                          {generated.subjectLines.map((subj, idx) => (
                            <button
                              key={idx}
                              type="button"
                              onClick={() => {
                                setSelectedSubjectIdx(idx);
                                void handleCopyText(subj, 'subject');
                              }}
                              className={`w-full text-left px-3 py-2 rounded-lg border text-xs transition-colors flex items-center justify-between gap-3 cursor-pointer ${
                                selectedSubjectIdx === idx
                                  ? 'border-indigo-600 dark:border-indigo-500 bg-indigo-50/60 dark:bg-indigo-950/40 text-slate-900 dark:text-white font-medium'
                                  : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50 text-slate-700 dark:text-slate-300'
                              }`}
                            >
                              <span className="truncate">{subj}</span>
                              <Copy className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    <div className="pt-6 space-y-8">
                      <section className="space-y-2.5">
                        <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                          Winning Cover Letter
                        </h2>
                        <div className="text-[15px] leading-relaxed text-slate-700 dark:text-slate-300 whitespace-pre-line">
                          {generated.executiveSummary}
                        </div>
                      </section>

                      {generated.clientGoalsIdentified.length > 0 && (
                        <section className="space-y-3 pt-6 border-t border-slate-100 dark:border-slate-800">
                          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                            Client Priorities Addressed
                          </h2>
                          <ol className="space-y-2">
                            {generated.clientGoalsIdentified.map((goal, idx) => (
                              <li
                                key={idx}
                                className="flex items-baseline gap-3 text-[15px] text-slate-700 dark:text-slate-300"
                              >
                                <span className="font-mono text-xs font-medium text-slate-400 tabular-nums shrink-0">
                                  0{idx + 1}.
                                </span>
                                <span>{goal}</span>
                              </li>
                            ))}
                          </ol>
                        </section>
                      )}

                      <section className="space-y-2 pt-6 border-t border-slate-100 dark:border-slate-800">
                        <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                          Relevant Past Wins
                        </h2>
                        <p className="text-[15px] leading-relaxed text-slate-700 dark:text-slate-300 whitespace-pre-line">
                          {generated.whyWorkWithMe}
                        </p>
                      </section>

                      <section className="space-y-2 pt-6 border-t border-slate-100 dark:border-slate-800">
                        <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                          Next Step
                        </h2>
                        <p className="text-[15px] leading-relaxed text-slate-700 dark:text-slate-300 whitespace-pre-line">
                          {generated.nextSteps}
                        </p>
                        <div className="pt-4 text-sm text-slate-600 dark:text-slate-400 whitespace-pre-line">
                          Best regards,{'\n'}
                          {profile.full_name}
                          {profile.specialty_title ? `\n${profile.specialty_title}` : ''}
                        </div>
                      </section>
                    </div>
                  </>
                )}
              </>
            )}

            {viewMode === 'scope' && (
              <div className="space-y-8">
                <div className="py-4 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 no-print">
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Deliverables, timeline, and 3 pricing tiers (Basic, Standard, Premium)
                  </p>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void handleCopyText(getScopeText(), 'tab-scope')}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {copiedId === 'tab-scope' ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                          Copied
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          Copy Text
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={handlePrintScope}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-indigo-600 hover:bg-indigo-700 dark:bg-indigo-500 dark:hover:bg-indigo-400 text-white rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      Print / Save as PDF
                    </button>
                  </div>
                </div>

                {pricingTiers.length > 0 && (
                  <section className="space-y-3">
                    <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                      Pricing Options
                    </h2>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      {pricingTiers.map((option, idx) => {
                        const isStandard = option.tier === 'Standard';
                        return (
                          <div
                            key={idx}
                            className={`rounded-xl border p-4 flex flex-col justify-between space-y-3 ${
                              isStandard
                                ? 'border-indigo-600 dark:border-indigo-500 bg-indigo-50/40 dark:bg-indigo-950/20'
                                : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950/40'
                            }`}
                          >
                            <div className="space-y-2">
                              <div className="flex items-baseline justify-between gap-2">
                                <span
                                  className={`text-xs font-semibold ${
                                    isStandard
                                      ? 'text-indigo-600 dark:text-indigo-400'
                                      : 'text-slate-500 dark:text-slate-400'
                                  }`}
                                >
                                  {option.tier}
                                </span>
                                <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                                  {option.timeline}
                                </span>
                              </div>
                              <div>
                                <p className="text-2xl font-semibold font-mono tabular-nums text-slate-900 dark:text-white">
                                  {option.priceAmount > 0
                                    ? formatCurrency(option.priceAmount, activeCurrency)
                                    : 'Custom'}
                                </p>
                                <p className="text-xs font-medium text-slate-700 dark:text-slate-300 mt-0.5">
                                  {option.label}
                                </p>
                              </div>
                              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                                {option.summary}
                              </p>
                            </div>

                            <ul className="space-y-1.5 pt-3 border-t border-slate-200/80 dark:border-slate-800 text-xs text-slate-700 dark:text-slate-300">
                              {(option.deliverables || []).map((item, dIdx) => (
                                <li key={dIdx} className="flex items-start gap-2">
                                  <Check className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400 shrink-0 mt-0.5" />
                                  <span>{item}</span>
                                </li>
                              ))}
                            </ul>
                          </div>
                        );
                      })}
                    </div>
                  </section>
                )}

                {generated.deliverables.length > 0 && (
                  <section className="space-y-3 pt-6 border-t border-slate-100 dark:border-slate-800">
                    <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                      Project Deliverables Breakdown
                    </h2>
                    <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-lg">
                      {generated.deliverables.map((item, idx) => (
                        <div key={idx} className="p-4">
                          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                            {item.name}
                          </h3>
                          <p className="text-sm text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
                            {item.description}
                          </p>
                        </div>
                      ))}
                    </div>
                  </section>
                )}

                {generated.milestones.length > 0 && (
                  <section className="space-y-3 pt-6 border-t border-slate-100 dark:border-slate-800">
                    <div className="flex items-baseline justify-between gap-4">
                      <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                        Estimated Timeline &amp; Milestones
                      </h2>
                      {totalInvestment > 0 && (
                        <span className="text-sm font-mono font-semibold tabular-nums text-slate-900 dark:text-white">
                          Standard Total: {formatCurrency(totalInvestment, activeCurrency)}
                        </span>
                      )}
                    </div>
                    <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-lg">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-600 dark:text-slate-300">
                            <th className="py-2.5 px-3.5">Phase</th>
                            <th className="py-2.5 px-3.5">Acceptance Deliverable</th>
                            <th className="py-2.5 px-3.5 whitespace-nowrap">Timeline</th>
                            <th className="py-2.5 px-3.5 text-right whitespace-nowrap">Fee</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                          {generated.milestones.map((m, idx) => (
                            <tr key={idx}>
                              <td className="py-2.5 px-3.5 font-medium text-slate-900 dark:text-white whitespace-nowrap">
                                {m.phase}
                              </td>
                              <td className="py-2.5 px-3.5 text-slate-600 dark:text-slate-300">
                                {m.scope}
                              </td>
                              <td className="py-2.5 px-3.5 text-slate-600 dark:text-slate-300 font-mono text-xs tabular-nums whitespace-nowrap">
                                {m.duration}
                              </td>
                              <td className="py-2.5 px-3.5 text-right font-mono tabular-nums text-slate-900 dark:text-slate-100 whitespace-nowrap">
                                {m.feeAmount > 0
                                  ? formatCurrency(m.feeAmount, activeCurrency)
                                  : 'Hourly / TBD'}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                        {totalInvestment > 0 && (
                          <tfoot>
                            <tr className="bg-slate-50 dark:bg-slate-800/60 border-t border-slate-200 dark:border-slate-800">
                              <td
                                colSpan={3}
                                className="py-2.5 px-3.5 text-xs font-semibold text-slate-700 dark:text-slate-300 text-right"
                              >
                                Estimated Milestone Total
                              </td>
                              <td className="py-2.5 px-3.5 text-right font-mono font-semibold tabular-nums text-slate-900 dark:text-white whitespace-nowrap">
                                {formatCurrency(totalInvestment, activeCurrency)}
                              </td>
                            </tr>
                          </tfoot>
                        )}
                      </table>
                    </div>
                  </section>
                )}

                <section className="space-y-3 pt-6 border-t border-slate-100 dark:border-slate-800">
                  <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                    In-Scope Checklist
                  </h2>
                  <ol className="space-y-2.5">
                    {(scopeDetails?.inScope || []).map((item, idx) => (
                      <li
                        key={idx}
                        className="flex items-baseline gap-3 text-[15px] text-slate-700 dark:text-slate-300"
                      >
                        <span className="font-mono text-xs font-medium text-emerald-700 dark:text-emerald-400 tabular-nums shrink-0">
                          0{idx + 1}.
                        </span>
                        <span>{item}</span>
                      </li>
                    ))}
                  </ol>
                </section>

                <section className="space-y-3 pt-6 border-t border-slate-100 dark:border-slate-800">
                  <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                    Out of Scope (Exclusions)
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Explicit boundaries outside this quote. Additional requests can be scoped via
                    change order.
                  </p>
                  <ul className="space-y-2">
                    {(scopeDetails?.outOfScope || []).map((item, idx) => (
                      <li
                        key={idx}
                        className="flex items-baseline gap-3 text-[15px] text-slate-700 dark:text-slate-300"
                      >
                        <span className="font-mono text-xs text-slate-400 shrink-0">—</span>
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </section>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-8 pt-6 border-t border-slate-100 dark:border-slate-800">
                  <section className="space-y-3">
                    <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                      Client Responsibilities
                    </h2>
                    <ul className="space-y-2">
                      {(scopeDetails?.clientResponsibilities || []).map((item, idx) => (
                        <li
                          key={idx}
                          className="flex items-baseline gap-2.5 text-sm text-slate-700 dark:text-slate-300"
                        >
                          <span className="font-mono text-xs text-slate-400 tabular-nums shrink-0">
                            0{idx + 1}.
                          </span>
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </section>

                  <section className="space-y-3">
                    <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                      Working Assumptions
                    </h2>
                    <ul className="space-y-2">
                      {(scopeDetails?.assumptions || []).map((item, idx) => (
                        <li
                          key={idx}
                          className="flex items-baseline gap-2.5 text-sm text-slate-700 dark:text-slate-300"
                        >
                          <span className="font-mono text-xs text-slate-400 tabular-nums shrink-0">
                            0{idx + 1}.
                          </span>
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </section>
                </div>

                {oneDoshAccount?.is_active && oneDoshAccount.account_number && (
                  <section className="pt-6 border-t border-slate-100 dark:border-slate-800 space-y-2">
                    <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                      Payment &amp; Remittance Details (One Dosh)
                    </h2>
                    <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                      <div>
                        <span className="text-slate-500 dark:text-slate-400">Account Name</span>
                        <p className="font-semibold text-slate-900 dark:text-white mt-0.5">
                          {oneDoshAccount.account_name}
                        </p>
                      </div>
                      <div>
                        <span className="text-slate-500 dark:text-slate-400">
                          Bank Account Number
                        </span>
                        <p className="font-mono font-semibold tabular-nums text-slate-900 dark:text-white mt-0.5">
                          {oneDoshAccount.account_number}
                        </p>
                      </div>
                      <div>
                        <span className="text-slate-500 dark:text-slate-400">Bank / Wallet</span>
                        <p className="font-medium text-slate-900 dark:text-white mt-0.5">
                          {oneDoshAccount.bank_name} ({oneDoshAccount.currency})
                          {oneDoshAccount.routing_or_tag ? ` · ${oneDoshAccount.routing_or_tag}` : ''}
                        </p>
                      </div>
                    </div>
                  </section>
                )}
              </div>
            )}

            {viewMode === 'follow_ups' && (
              <div className="space-y-6">
                <div className="py-4 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 no-print">
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Short, polite message to send if the client hasn&apos;t replied after 3 days
                  </p>
                  <button
                    type="button"
                    onClick={() => void handleCopyText(getFollowUpText(0), 'tab-followup')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {copiedId === 'tab-followup' ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        Copy Text
                      </>
                    )}
                  </button>
                </div>

                <div className="space-y-5">
                  {followUpMessages.map((msg, idx) => {
                    const copyKey = `followup-${idx}`;
                    return (
                      <div
                        key={idx}
                        className={`border rounded-lg p-5 space-y-3 ${
                          idx === 0
                            ? 'border-indigo-200 dark:border-indigo-900 bg-indigo-50/20 dark:bg-indigo-950/15'
                            : 'border-slate-200 dark:border-slate-800'
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
                          <div className="min-w-0">
                            <p className="text-xs font-medium text-indigo-600 dark:text-indigo-400">
                              {idx === 0 ? '3-Day Follow-Up Script' : msg.timing}
                            </p>
                            <p className="text-sm font-semibold text-slate-900 dark:text-white mt-0.5">
                              Subject: {msg.subject}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              void handleCopyText(`Subject: ${msg.subject}\n\n${msg.body}`, copyKey)
                            }
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            {copiedId === copyKey ? (
                              <>
                                <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                                Copied
                              </>
                            ) : (
                              <>
                                <Copy className="w-3.5 h-3.5" />
                                Copy Text
                              </>
                            )}
                          </button>
                        </div>
                        <p className="text-[15px] leading-relaxed text-slate-700 dark:text-slate-300 whitespace-pre-line">
                          {msg.body}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </article>
        )}
      </section>
    </div>
  );
};
