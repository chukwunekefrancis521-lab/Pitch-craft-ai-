import React, { useState } from 'react';
import { ArrowRight, Check, Moon, Sun } from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import { PWAInstallButton } from './PWAInstallButton';

interface LandingPageProps {
  isDark: boolean;
  onToggleTheme: () => void;
  onOpenAuth: (mode?: 'login' | 'signup') => void;
  isAuthenticated: boolean;
  onEnterWorkspace: () => void;
}

type PreviewTab = 'proposal' | 'scope' | 'followup';

export const LandingPage: React.FC<LandingPageProps> = ({
  isDark,
  onToggleTheme,
  onOpenAuth,
  isAuthenticated,
  onEnterWorkspace,
}) => {
  const [previewTab, setPreviewTab] = useState<PreviewTab>('proposal');

  const handlePrimaryAction = () => {
    if (isAuthenticated) {
      onEnterWorkspace();
    } else {
      onOpenAuth();
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors">
      {/* Top Bar Contract: 3 zones separated by gap-8 */}
      <header className="border-b border-slate-200 dark:border-slate-800 bg-white/90 dark:bg-slate-950/90 backdrop-blur-sm sticky top-0 z-30">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <a
            href="#top"
            className="whitespace-nowrap shrink-0"
          >
            <BrandLogo size="sm" />
          </a>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-300">
            <a
              href="#workflow"
              className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              How It Works
            </a>
            <a
              href="#deliverables"
              className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Deliverables
            </a>
            <a
              href="#platforms"
              className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Platforms
            </a>
            <a
              href="#pricing"
              className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Pricing
            </a>
          </nav>

          <div className="flex items-center gap-2.5 shrink-0">
            <PWAInstallButton />
            <button
              type="button"
              onClick={handlePrimaryAction}
              className="px-4 py-2 text-xs font-medium bg-indigo-600 hover:bg-indigo-700 dark:bg-indigo-500 dark:hover:bg-indigo-400 text-white rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isAuthenticated ? 'Open Workspace' : 'Try for Free'}
            </button>
          </div>
        </div>
      </header>

      <main id="top">
        {/* Hero Split */}
        <section className="max-w-6xl mx-auto px-6 pt-14 pb-16 lg:pt-20 lg:pb-20">
          <div className="flex items-center justify-between gap-4 mb-8">
            <div className="flex items-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-400">
              <span>Upwork</span>
              <span aria-hidden="true">·</span>
              <span>Fiverr</span>
              <span aria-hidden="true">·</span>
              <span>LinkedIn</span>
            </div>
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
              className="inline-flex items-center gap-2 px-3 py-1.5 text-xs font-medium border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isDark ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
              {isDark ? 'Light Theme' : 'Dark Theme'}
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
            {/* Hero Left */}
            <div className="lg:col-span-6 flex flex-col justify-between space-y-8">
              <div className="space-y-5">
                <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-tight text-slate-900 dark:text-white leading-[1.08] text-balance">
                  Win more Upwork, Fiverr, and LinkedIn jobs in 30 seconds.
                </h1>
                <p className="text-base sm:text-lg text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl">
                  Paste any client job description. PitchCraft AI combines your specialty, rates,
                  and past wins to produce a tailored proposal, a structured Statement of Work, and
                  timed follow-up messages.
                </p>
              </div>

              <div className="space-y-4">
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={handlePrimaryAction}
                    className="inline-flex items-center gap-2 px-6 py-3.5 text-sm font-medium bg-indigo-600 hover:bg-indigo-700 dark:bg-indigo-500 dark:hover:bg-indigo-400 text-white rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {isAuthenticated
                      ? 'Go to Proposal Studio'
                      : 'Try for Free (3 Free Proposals)'}
                    <ArrowRight className="w-4 h-4" />
                  </button>
                  <PWAInstallButton alwaysShow variant="hero" />
                  {!isAuthenticated && (
                    <button
                      type="button"
                      onClick={() => onOpenAuth('login')}
                      className="text-sm font-medium text-slate-700 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors whitespace-nowrap cursor-pointer"
                    >
                      Existing user? Sign in
                    </button>
                  )}
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Every new account starts with 3 free proposal credits · No credit card required
                </p>
              </div>
            </div>

            {/* Hero Right: Live Output Specimen */}
            <div className="lg:col-span-6">
              <div className="lg:h-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 flex flex-col justify-between">
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
                    <div>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Sample Output · Verve Commerce
                      </p>
                      <p className="text-sm font-semibold text-slate-900 dark:text-white mt-0.5">
                        SaaS Checkout &amp; Billing Overhaul
                      </p>
                    </div>
                    <div className="inline-flex items-center p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
                      {(
                        [
                          { id: 'proposal', label: 'Proposal' },
                          { id: 'scope', label: 'Scope' },
                          { id: 'followup', label: 'Follow-Up' },
                        ] as const
                      ).map((tab) => (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => setPreviewTab(tab.id)}
                          className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                            previewTab === tab.id
                              ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                          }`}
                        >
                          {tab.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="pt-5 space-y-4 text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                    {previewTab === 'proposal' && (
                      <>
                        <p>
                          Your 42% drop-off between workspace creation and paid activation points to
                          friction in the 6-step billing handoff—not top-of-funnel demand.
                        </p>
                        <div className="border border-slate-200 dark:border-slate-800 rounded-lg divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                          <div className="px-3.5 py-2.5 flex items-center justify-between">
                            <span className="font-medium text-slate-900 dark:text-white">
                              Phase 1 · Funnel Audit &amp; Figma Flow
                            </span>
                            <span className="font-mono tabular-nums text-slate-600 dark:text-slate-300">
                              $2,400
                            </span>
                          </div>
                          <div className="px-3.5 py-2.5 flex items-center justify-between">
                            <span className="font-medium text-slate-900 dark:text-white">
                              Phase 2 · React UI &amp; Stripe Billing
                            </span>
                            <span className="font-mono tabular-nums text-slate-600 dark:text-slate-300">
                              $4,200
                            </span>
                          </div>
                          <div className="px-3.5 py-2.5 flex items-center justify-between bg-slate-50 dark:bg-slate-800/60">
                            <span className="font-semibold text-slate-900 dark:text-white">
                              Total Investment · 4 Weeks
                            </span>
                            <span className="font-mono font-semibold tabular-nums text-indigo-600 dark:text-indigo-400">
                              $6,600
                            </span>
                          </div>
                        </div>
                      </>
                    )}

                    {previewTab === 'scope' && (
                      <div className="space-y-3 text-xs">
                        <div>
                          <p className="font-semibold text-slate-900 dark:text-white mb-1.5">
                            In-Scope Deliverables
                          </p>
                          <ul className="space-y-1 text-slate-600 dark:text-slate-300">
                            <li>01. Funnel drop-off teardown and interactive Figma prototype</li>
                            <li>02. Production React + Tailwind onboarding wizard components</li>
                            <li>03. Stripe webhook &amp; subscription upgrade state integration</li>
                          </ul>
                        </div>
                        <div className="pt-3 border-t border-slate-100 dark:border-slate-800">
                          <p className="font-semibold text-slate-900 dark:text-white mb-1.5">
                            Out of Scope (Protected)
                          </p>
                          <ul className="space-y-1 text-slate-500 dark:text-slate-400">
                            <li>— Legacy database schema migration or marketing site pages</li>
                            <li>— Paid ad creative or post-launch A/B test management</li>
                          </ul>
                        </div>
                      </div>
                    )}

                    {previewTab === 'followup' && (
                      <div className="space-y-3 text-xs">
                        <div className="border border-slate-200 dark:border-slate-800 rounded-lg p-3.5 space-y-1.5">
                          <p className="font-medium text-indigo-600 dark:text-indigo-400">
                            Day 3 · Gentle Check-In
                          </p>
                          <p className="font-semibold text-slate-900 dark:text-white">
                            Subject: Quick thought on Verve&apos;s onboarding drop-off
                          </p>
                          <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                            Hi Hannah — sharing a quick note in case the team is reviewing quotes
                            this week. Moving card collection after workspace preview usually cuts
                            step-3 abandonment by 15–20%. Happy to walk through Phase 1 on Thursday.
                          </p>
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                <div className="pt-5 mt-5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                  <span>Generated from 1 job description</span>
                  <span className="font-mono tabular-nums">Proposal + Scope + 3 Follow-Ups</span>
                </div>
              </div>
            </div>
          </div>

          {/* Full-width 4-Column Metric Strip */}
          <div className="mt-12 grid grid-cols-2 lg:grid-cols-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl divide-y lg:divide-y-0 lg:divide-x divide-slate-200 dark:divide-slate-800">
            <div className="p-5">
              <p className="text-2xl font-semibold font-mono tabular-nums text-slate-900 dark:text-white">
                30s
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                From pasted job post to ready-to-send pitch
              </p>
            </div>
            <div className="p-5">
              <p className="text-2xl font-semibold font-mono tabular-nums text-slate-900 dark:text-white">
                3-in-1
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                Proposal, Project Scope, and Follow-Up sequence
              </p>
            </div>
            <div className="p-5">
              <p className="text-2xl font-semibold font-mono tabular-nums text-indigo-600 dark:text-indigo-400">
                3 Free
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                Proposal credits granted automatically on signup
              </p>
            </div>
            <div className="p-5">
              <p className="text-2xl font-semibold font-mono tabular-nums text-slate-900 dark:text-white">
                1-Click
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                Copy clean text, markdown scope, or PDF export
              </p>
            </div>
          </div>
        </section>

        {/* Section 01: How It Works */}
        <section
          id="workflow"
          className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/50 py-16 lg:py-20"
        >
          <div className="max-w-6xl mx-auto px-6 space-y-10">
            <div className="max-w-2xl space-y-2">
              <h2 className="font-display text-2xl sm:text-3xl font-semibold text-slate-900 dark:text-white tracking-tight text-balance">
                Built to turn raw job posts into closed retainers
              </h2>
              <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300">
                Stop rewriting the same cover letter from scratch or losing margin to vague scopes.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
              <div className="space-y-2.5">
                <p className="font-mono text-xs font-medium text-indigo-600 dark:text-indigo-400 tabular-nums">
                  01. Save Your Profile Once
                </p>
                <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                  Skills, Rate &amp; Past Wins
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  Store your specialty title, core skills, rate baseline, and real case study
                  metrics so every pitch reflects your actual track record.
                </p>
              </div>

              <div className="space-y-2.5">
                <p className="font-mono text-xs font-medium text-indigo-600 dark:text-indigo-400 tabular-nums">
                  02. Paste Any Client Brief
                </p>
                <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                  Upwork, Fiverr, or LinkedIn
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  Drop in the client job description, select your pricing model and tone, and
                  generate the complete commercial package in seconds.
                </p>
              </div>

              <div className="space-y-2.5">
                <p className="font-mono text-xs font-medium text-indigo-600 dark:text-indigo-400 tabular-nums">
                  03. Send &amp; Follow Up
                </p>
                <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                  Scope Guardrails &amp; Cadence
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  Copy your winning pitch, attach a clear Out-of-Scope boundary list, and keep your
                  Day 3, Day 7, and Day 14 follow-ups ready in your library.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Section 02: Asymmetric Bento Grid */}
        <section id="deliverables" className="py-16 lg:py-20 max-w-6xl mx-auto px-6 space-y-10">
          <div className="max-w-2xl space-y-2">
            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-slate-900 dark:text-white tracking-tight text-balance">
              Everything required to win the deal and protect your time
            </h2>
          </div>

          <div id="platforms" className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-7 space-y-3">
              <p className="text-xs font-medium text-indigo-600 dark:text-indigo-400">
                Structured Project Scope
              </p>
              <h3 className="text-xl font-semibold text-slate-900 dark:text-white">
                Prevent scope creep before kickoff
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed max-w-2xl">
                Every generated brief includes explicit In-Scope deliverables, Out-of-Scope
                exclusions, Client Responsibilities, Working Assumptions, and phased milestone
                payments—ready to paste into a contract or export as PDF.
              </p>
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-7 space-y-3">
              <p className="text-xs font-medium text-indigo-600 dark:text-indigo-400">
                Platform-Native Pitches
              </p>
              <h3 className="text-xl font-semibold text-slate-900 dark:text-white">
                Upwork, Fiverr &amp; LinkedIn
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                Switch between Full Proposal, Job Bid, Project Scope, Cold Email, and Follow-Up
                modes calibrated for how buyers read on each channel.
              </p>
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-7 space-y-3">
              <p className="text-xs font-medium text-indigo-600 dark:text-indigo-400">
                3-Step Follow-Up Sequence
              </p>
              <h3 className="text-xl font-semibold text-slate-900 dark:text-white">
                Never lose a warm lead to silence
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                Get Day 3, Day 7, and Day 14 follow-up messages tailored to the exact client pain
                point—polite, specific, and ready to copy.
              </p>
            </div>

            <div className="lg:col-span-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-7 space-y-3">
              <p className="text-xs font-medium text-indigo-600 dark:text-indigo-400">
                Persistent Freelancer Workspace
              </p>
              <h3 className="text-xl font-semibold text-slate-900 dark:text-white">
                Your profile, milestone calculator, and proposal pipeline synced
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed max-w-2xl">
                Every proposal you generate is saved to your personal library with Draft, Sent, and
                Won tracking alongside your Freelancer Profile and Scope Rate Calculator.
              </p>
            </div>
          </div>
        </section>

        {/* Section 03: Pricing */}
        <section
          id="pricing"
          className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/50 py-16 lg:py-20"
        >
          <div className="max-w-4xl mx-auto px-6 space-y-10">
            <div className="text-center space-y-2">
              <h2 className="font-display text-2xl sm:text-3xl font-semibold text-slate-900 dark:text-white tracking-tight">
                Simple pricing built for freelancers
              </h2>
              <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300">
                Start with 3 free proposals or go Pro for $12/month or $45/year.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-stretch">
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-7 flex flex-col justify-between space-y-6">
                <div className="space-y-4">
                  <div className="flex items-baseline justify-between">
                    <div>
                      <h3 className="text-lg font-semibold text-slate-900 dark:text-white">Free</h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        3 proposals total
                      </p>
                    </div>
                    <span className="font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
                      $0
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    For solo freelancers testing PitchCraft AI on live client briefs
                  </p>
                  <ul className="space-y-2.5 pt-2 text-sm text-slate-700 dark:text-slate-300">
                    <li className="flex items-center gap-2.5">
                      <Check className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0" />
                      <span>3 proposals total included automatically</span>
                    </li>
                    <li className="flex items-center gap-2.5">
                      <Check className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0" />
                      <span>Winning Cover Letter, Scope &amp; 3-Day Follow-Up</span>
                    </li>
                    <li className="flex items-center gap-2.5">
                      <Check className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0" />
                      <span>Saved Freelancer Profile &amp; Proposal History</span>
                    </li>
                  </ul>
                </div>

                <button
                  type="button"
                  onClick={handlePrimaryAction}
                  className="w-full h-11 px-4 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-900 dark:text-white text-sm font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                >
                  {isAuthenticated ? 'Open Workspace' : 'Try for Free (3 Free Proposals)'}
                </button>
              </div>

              <div className="bg-white dark:bg-slate-900 border-2 border-indigo-600 dark:border-indigo-500 rounded-xl p-7 flex flex-col justify-between space-y-6">
                <div className="space-y-4">
                  <div className="flex items-baseline justify-between gap-4">
                    <div>
                      <p className="text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                        Pro Plan
                      </p>
                      <h3 className="text-lg font-semibold text-slate-900 dark:text-white">Pro</h3>
                    </div>
                    <div className="text-right">
                      <span className="font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
                        $12
                      </span>
                      <span className="text-xs text-slate-500 dark:text-slate-400"> / month</span>
                      <p className="text-xs font-mono tabular-nums text-indigo-600 dark:text-indigo-400">
                        or $45 / year
                      </p>
                    </div>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    For active freelancers pitching weekly across Upwork, Fiverr, and LinkedIn
                  </p>
                  <ul className="space-y-2.5 pt-2 text-sm text-slate-700 dark:text-slate-300">
                    <li className="flex items-center gap-2.5">
                      <Check className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
                      <span>Unlimited proposals, scopes &amp; follow-ups</span>
                    </li>
                    <li className="flex items-center gap-2.5">
                      <Check className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
                      <span>PDF scope export &amp; Basic / Standard / Premium pricing</span>
                    </li>
                    <li className="flex items-center gap-2.5">
                      <Check className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
                      <span>Priority AI generation &amp; unlimited refinements</span>
                    </li>
                  </ul>
                </div>

                <button
                  type="button"
                  onClick={handlePrimaryAction}
                  className="w-full h-11 px-4 bg-indigo-600 hover:bg-indigo-700 dark:bg-indigo-500 dark:hover:bg-indigo-400 text-white text-sm font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                >
                  {isAuthenticated ? 'Upgrade in Workspace' : 'Start Free, Upgrade Anytime'}
                </button>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-slate-200 dark:border-slate-800 py-8">
        <div className="max-w-6xl mx-auto px-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500 dark:text-slate-400">
          <BrandLogo
            size="sm"
            wordmarkClassName="font-display font-semibold text-slate-900 dark:text-white"
          />
          <div className="flex items-center gap-6">
            <a href="#workflow" className="hover:text-slate-900 dark:hover:text-white">
              Workflow
            </a>
            <a href="#deliverables" className="hover:text-slate-900 dark:hover:text-white">
              Deliverables
            </a>
            <a href="#pricing" className="hover:text-slate-900 dark:hover:text-white">
              Pricing
            </a>
            <button
              type="button"
              onClick={onToggleTheme}
              className="hover:text-slate-900 dark:hover:text-white cursor-pointer"
            >
              {isDark ? 'Light Mode' : 'Dark Mode'}
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
};
