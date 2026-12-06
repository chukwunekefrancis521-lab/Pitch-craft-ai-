import {
  FreelancerProfile,
  GeneratedProposalContent,
  PitchFormat,
  ProposalInput,
  SampleBriefPreset,
} from '../types/proposal';

export const DEFAULT_PROFILE: FreelancerProfile = {
  user_id: '',
  full_name: 'Alex Morgan',
  specialty_title: 'Senior Product Designer & Full-Stack Developer',
  core_skills: 'React, TypeScript, Figma, Conversion Optimization, Stripe',
  hourly_or_project_rate: '$135/hr',
  hourly_rate_numeric: 135,
  currency: 'USD',
  past_wins_and_portfolio:
    'Redesigned checkout architecture for a Series B DTC brand, lifting mobile conversion by 24% in 6 weeks. Built multi-tenant analytics workspaces for three B2B SaaS teams from 0 to launch. Portfolio: https://alexmorgan.studio',
};

export const DEFAULT_INPUT: ProposalInput = {
  format: 'proposal',
  clientName: '',
  companyName: '',
  projectTitle: '',
  briefText: '',
  pricingModel: 'milestone',
  targetBudget: '6500',
  timeline: '4 weeks',
  tone: 'consultative',
  customAngle: '',
  currency: 'USD',
};

export const SAMPLE_BRIEFS: SampleBriefPreset[] = [
  {
    id: 'saas-checkout',
    label: 'SaaS Onboarding & Checkout Redesign',
    discipline: 'Product & Engineering',
    format: 'proposal',
    clientName: 'Hannah Park',
    companyName: 'Verve Commerce',
    projectTitle: 'Self-Serve Onboarding & Billing Flow Overhaul',
    pricingModel: 'milestone',
    targetBudget: '7800',
    timeline: '5 weeks',
    tone: 'consultative',
    customAngle: 'Emphasize mobile conversion lift and clean handoff to their React engineering team.',
    briefText:
      'We are a B2B e-commerce platform seeing a 42% drop-off between workspace creation and paid plan activation. Our current billing modal and 6-step setup wizard feel dated and confuse non-technical store owners. We need a senior designer/developer to audit the funnel, redesign the activation flow in Figma, and ship production React + Tailwind components alongside Stripe subscription state handling.',
  },
  {
    id: 'project-scope-portal',
    label: 'Client Portal Scope of Work',
    discipline: 'Full-Stack Web App',
    format: 'scope',
    clientName: 'Claire Bennett',
    companyName: 'Northstar Advisory',
    projectTitle: 'Client Document & Milestone Portal',
    pricingModel: 'milestone',
    targetBudget: '9200',
    timeline: '6 weeks',
    tone: 'executive',
    customAngle: 'Define clear out-of-scope boundaries around legacy CRM data migration.',
    briefText:
      'We need a formal Statement of Work for a lightweight client portal where consulting clients can log in, review weekly deliverables, sign off on milestones, and download invoices. Must integrate with Stripe for milestone payments and support role-based access for 3 internal partners.',
  },
  {
    id: 'upwork-analytics',
    label: 'B2B Analytics Dashboard (Upwork Bid)',
    discipline: 'Frontend Engineering',
    format: 'job_bid',
    clientName: 'Marcus Vance',
    companyName: 'Kestrel Freight',
    projectTitle: 'Fleet Telemetry & Margin Reporting UI',
    pricingModel: 'fixed',
    targetBudget: '4200',
    timeline: '3 weeks',
    tone: 'direct',
    customAngle: 'Highlight fast turnaround and experience with dense financial tables.',
    briefText:
      'Looking for an experienced React + TypeScript developer to build a clean internal operations dashboard for our logistics dispatch team. Must support CSV export, multi-column filtering, lane profitability tables, and crisp mobile responsiveness. API endpoints are already documented in OpenAPI. Need someone who can start this Monday and communicate asynchronously.',
  },
  {
    id: 'cold-fintech',
    label: 'Series A Fintech Positioning (LinkedIn / Cold Pitch)',
    discipline: 'Strategy & Copywriting',
    format: 'cold_email',
    clientName: 'David Chen',
    companyName: 'LedgerFlow',
    projectTitle: 'Homepage Messaging & Enterprise Sales Deck',
    pricingModel: 'fixed',
    targetBudget: '3500',
    timeline: '2 weeks',
    tone: 'executive',
    customAngle: 'Reference their recent seed-to-Series-A shift toward mid-market CFO buyers.',
    briefText:
      'LedgerFlow just raised $8M to automate AP reconciliation for mid-market finance teams, but their current homepage still reads like a tool for solo bookkeepers. Pitch a 2-week messaging sprint covering homepage copy, positioning hierarchy, and an executive sales one-pager.',
  },
];

export const FORMAT_LABELS: Record<PitchFormat, string> = {
  proposal: 'Full Proposal',
  scope: 'Project Scope',
  job_bid: 'Upwork / Job Bid',
  cold_email: 'LinkedIn / Cold Pitch',
  follow_up: 'Follow-Up',
};

export function formatCurrency(amount: number, currency = 'USD'): string {
  const safeAmount = Number.isFinite(amount) ? amount : 0;
  try {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: currency || 'USD',
      maximumFractionDigits: 0,
    }).format(safeAmount);
  } catch {
    return `${currency} ${safeAmount.toLocaleString('en-US')}`;
  }
}

export function calculateTotalInvestment(content: GeneratedProposalContent | null): number {
  if (!content || !Array.isArray(content.milestones)) return 0;
  return content.milestones.reduce((sum, m) => sum + (Number(m.feeAmount) || 0), 0);
}

export function buildScopeMarkdownExport(
  content: GeneratedProposalContent,
  input: ProposalInput,
  profile: FreelancerProfile
): string {
  const currency = input.currency || profile.currency || 'USD';
  const total = calculateTotalInvestment(content);
  const scope = content.scopeDetails;

  const lines: string[] = [
    `# Project Scope: ${content.title}`,
    '',
    `Prepared for: ${input.clientName || 'Client Team'}${input.companyName ? ` (${input.companyName})` : ''}`,
    `Prepared by: ${profile.full_name} · ${profile.specialty_title}`,
    `Timeline: ${input.timeline || 'TBD'}`,
    '',
    '## In-Scope Deliverables',
    ...(scope?.inScope || []).map((item) => `- ${item}`),
    '',
    '## Out of Scope (Exclusions)',
    ...(scope?.outOfScope || []).map((item) => `- ${item}`),
    '',
    '## Client Responsibilities',
    ...(scope?.clientResponsibilities || []).map((item) => `- ${item}`),
    '',
    '## Working Assumptions',
    ...(scope?.assumptions || []).map((item) => `- ${item}`),
    '',
  ];

  if (scope?.pricingTiers && scope.pricingTiers.length > 0) {
    lines.push('## Pricing Options (Basic / Standard / Premium)');
    scope.pricingTiers.forEach((opt) => {
      const priceStr = opt.priceAmount > 0 ? formatCurrency(opt.priceAmount, currency) : 'Custom';
      lines.push(`### ${opt.tier}: ${opt.label} — ${priceStr} (${opt.timeline})`);
      lines.push(opt.summary);
      (opt.deliverables || []).forEach((d) => lines.push(`- ${d}`));
      lines.push('');
    });
  }

  if (content.milestones.length > 0) {
    lines.push('## Milestone Schedule & Fees');
    content.milestones.forEach((m) => {
      const feeText = m.feeAmount > 0 ? formatCurrency(m.feeAmount, currency) : 'Included / Hourly';
      lines.push(`- **${m.phase}** (${m.duration}): ${m.scope} — ${feeText}`);
    });
    if (total > 0) {
      lines.push(`\n**Total Quoted Investment:** ${formatCurrency(total, currency)}`);
    }
  }

  return lines.join('\n');
}

export function buildMarkdownExport(
  content: GeneratedProposalContent,
  input: ProposalInput,
  profile: FreelancerProfile
): string {
  const currency = input.currency || profile.currency || 'USD';
  const total = calculateTotalInvestment(content);

  if (input.format === 'cold_email' || input.format === 'follow_up') {
    const lines = [
      `Subject: ${content.subjectLines?.[0] || content.title}`,
      '',
      content.fullFormattedText,
    ];
    return lines.join('\n');
  }

  if (input.format === 'scope') {
    return buildScopeMarkdownExport(content, input, profile);
  }

  const lines: string[] = [
    `# ${content.title}`,
    '',
    `Prepared for: ${input.clientName || 'Client Team'}${input.companyName ? ` (${input.companyName})` : ''}`,
    `Prepared by: ${profile.full_name} · ${profile.specialty_title}`,
    `Timeline: ${input.timeline || 'TBD'}`,
    '',
    '## Executive Summary',
    content.executiveSummary,
    '',
    '## Key Objectives',
    ...content.clientGoalsIdentified.map((g, i) => `${i + 1}. ${g}`),
    '',
    '## Scope & Deliverables',
    ...content.deliverables.map((d) => `- **${d.name}**: ${d.description}`),
    '',
  ];

  if (content.milestones.length > 0) {
    lines.push('## Milestones & Investment');
    content.milestones.forEach((m) => {
      const feeText = m.feeAmount > 0 ? formatCurrency(m.feeAmount, currency) : 'Included / Hourly';
      lines.push(`- **${m.phase}** (${m.duration}): ${m.scope} — ${feeText}`);
    });
    if (total > 0) {
      lines.push(`\n**Total Estimated Investment:** ${formatCurrency(total, currency)}`);
    }
    lines.push('');
  }

  lines.push('## Why Work Together');
  lines.push(content.whyWorkWithMe);
  lines.push('');
  lines.push('## Next Steps');
  lines.push(content.nextSteps);
  lines.push('');
  lines.push(`Best regards,\n${profile.full_name}`);

  return lines.join('\n');
}
