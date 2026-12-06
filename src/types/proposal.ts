export type PitchFormat = 'proposal' | 'scope' | 'job_bid' | 'cold_email' | 'follow_up';

export type PricingModel = 'fixed' | 'milestone' | 'retainer' | 'hourly';

export type PitchTone =
  | 'direct'
  | 'consultative'
  | 'short_punchy'
  | 'executive'
  | 'collaborative';

export type ProposalStatus = 'Draft' | 'Sent' | 'Won' | 'Archived';

export type PlanTier = 'free' | 'pro';

export type BillingCycle = 'monthly' | 'yearly';

export interface UserAccount {
  user_id: string;
  email: string;
  display_name: string;
  credits: number;
  plan: PlanTier;
  billing_cycle?: BillingCycle;
  payment_reference?: string;
  card_brand?: string;
  card_last4?: string;
  paid_at?: unknown;
  created_at?: unknown;
  updated_at?: unknown;
}

export interface PaymentRecord {
  payment_id: string;
  user_id: string;
  plan: 'pro';
  billing_cycle: BillingCycle;
  amount_usd: number;
  currency: string;
  card_brand: string;
  card_last4: string;
  cardholder_name: string;
  payment_mode: 'stripe' | 'sandbox' | 'onedosh_transfer';
  status: 'paid';
  created_at?: unknown;
}

export interface OneDoshPayoutAccount {
  user_id: string;
  provider: 'onedosh';
  account_name: string;
  account_number: string;
  bank_name: string;
  currency: 'USD' | 'NGN';
  routing_or_tag: string;
  is_active: boolean;
  created_at?: unknown;
  updated_at?: unknown;
}

export interface FreelancerProfile {
  user_id: string;
  full_name: string;
  specialty_title: string;
  core_skills: string;
  hourly_or_project_rate: string;
  hourly_rate_numeric: number;
  currency: string;
  past_wins_and_portfolio: string;
}

export interface DeliverableItem {
  name: string;
  description: string;
}

export interface MilestoneItem {
  phase: string;
  scope: string;
  duration: string;
  feeAmount: number;
}

export interface PricingOption {
  tier: 'Basic' | 'Standard' | 'Premium';
  label: string;
  priceAmount: number;
  timeline: string;
  summary: string;
  deliverables: string[];
}

export interface StructuredProjectScope {
  inScope: string[];
  outOfScope: string[];
  clientResponsibilities: string[];
  assumptions: string[];
  pricingTiers?: PricingOption[];
}

export interface FollowUpMessage {
  timing: string;
  subject: string;
  body: string;
}

export interface GeneratedProposalContent {
  title: string;
  subjectLines: string[];
  executiveSummary: string;
  clientGoalsIdentified: string[];
  deliverables: DeliverableItem[];
  milestones: MilestoneItem[];
  scopeDetails: StructuredProjectScope;
  followUpMessages: FollowUpMessage[];
  whyWorkWithMe: string;
  nextSteps: string;
  fullFormattedText: string;
}

export interface ProposalInput {
  format: PitchFormat;
  clientName: string;
  companyName: string;
  projectTitle: string;
  briefText: string;
  pricingModel: PricingModel;
  targetBudget: string;
  timeline: string;
  tone: PitchTone;
  customAngle: string;
  currency: string;
}

export interface SavedProposal {
  id: string;
  user_id: string;
  job_title: string;
  client_job_description: string;
  tone: PitchTone;
  generated_pitch: string;
  generated_scope: string;
  generated_followup: string;
  createdAt: string;
  updatedAt: string;
  status: ProposalStatus;
  input: ProposalInput;
  content: GeneratedProposalContent;
  totalInvestment: number;
}

export interface SampleBriefPreset {
  id: string;
  label: string;
  discipline: string;
  format: PitchFormat;
  clientName: string;
  companyName: string;
  projectTitle: string;
  pricingModel: PricingModel;
  targetBudget: string;
  timeline: string;
  tone: PitchTone;
  briefText: string;
  customAngle: string;
}
