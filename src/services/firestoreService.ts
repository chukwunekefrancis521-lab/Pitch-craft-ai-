import { User } from 'firebase/auth';
import {
  Timestamp,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { buildScopeMarkdownExport, calculateTotalInvestment } from '../data/presets';
import { auth, db } from '../lib/firebase';
import {
  BillingCycle,
  FreelancerProfile,
  GeneratedProposalContent,
  OneDoshPayoutAccount,
  PaymentRecord,
  ProposalInput,
  ProposalStatus,
  SavedProposal,
  UserAccount,
} from '../types/proposal';

export interface ChargePaymentReceipt {
  paymentId: string;
  plan: 'pro';
  billingCycle: BillingCycle;
  amountUsd: number;
  currency: string;
  cardBrand: string;
  cardLast4: string;
  cardholderName: string;
  paymentMode: 'stripe' | 'sandbox' | 'onedosh_transfer';
  status: 'paid';
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

function clampStr(value: string | undefined, max: number, fallback = ''): string {
  const clean = (value ?? fallback).trim();
  if (!clean && fallback) return fallback.slice(0, max);
  return clean.slice(0, max);
}

function toIsoString(val: unknown): string {
  if (val instanceof Timestamp) {
    return val.toDate().toISOString();
  }
  if (typeof val === 'string') return val;
  return new Date().toISOString();
}

export async function ensureUserAccount(user: User): Promise<UserAccount> {
  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);

  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return snap.data() as UserAccount;
    }

    const newAccount = {
      user_id: user.uid,
      email: clampStr(user.email || `${user.uid}@user.local`, 254),
      display_name: clampStr(user.displayName || 'Freelancer', 120, 'Freelancer'),
      credits: 3,
      plan: 'free' as const,
      created_at: serverTimestamp(),
      updated_at: serverTimestamp(),
    };

    await setDoc(ref, newAccount);
    return {
      ...newAccount,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function decrementUserCredit(uid: string): Promise<void> {
  const path = `users/${uid}`;
  const ref = doc(db, 'users', uid);
  try {
    await updateDoc(ref, {
      credits: increment(-1),
      updated_at: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function recordProUpgradeInFirestore(
  uid: string,
  receipt: ChargePaymentReceipt
): Promise<Partial<UserAccount>> {
  const paymentPath = `payments/${receipt.paymentId}`;
  const userPath = `users/${uid}`;

  const paymentRecord: PaymentRecord = {
    payment_id: clampStr(receipt.paymentId, 120),
    user_id: uid,
    plan: 'pro',
    billing_cycle: receipt.billingCycle,
    amount_usd: receipt.amountUsd === 45 ? 45 : 12,
    currency: 'USD',
    card_brand: clampStr(receipt.cardBrand, 30, 'Bank Card'),
    card_last4: clampStr(receipt.cardLast4, 4, '0000'),
    cardholder_name: clampStr(receipt.cardholderName, 120, 'Cardholder'),
    payment_mode:
      receipt.paymentMode === 'stripe'
        ? 'stripe'
        : receipt.paymentMode === 'onedosh_transfer'
          ? 'onedosh_transfer'
          : 'sandbox',
    status: 'paid',
    created_at: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'payments', receipt.paymentId), paymentRecord);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, paymentPath);
  }

  try {
    await updateDoc(doc(db, 'users', uid), {
      plan: 'pro',
      billing_cycle: receipt.billingCycle,
      payment_reference: paymentRecord.payment_id,
      card_brand: paymentRecord.card_brand,
      card_last4: paymentRecord.card_last4,
      paid_at: serverTimestamp(),
      updated_at: serverTimestamp(),
    });

    return {
      plan: 'pro',
      billing_cycle: receipt.billingCycle,
      payment_reference: paymentRecord.payment_id,
      card_brand: paymentRecord.card_brand,
      card_last4: paymentRecord.card_last4,
      paid_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, userPath);
  }
}

export async function getOneDoshPayoutAccount(uid: string): Promise<OneDoshPayoutAccount | null> {
  const path = `payoutAccounts/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'payoutAccounts', uid));
    if (!snap.exists()) return null;
    const data = snap.data();
    return {
      user_id: data.user_id || uid,
      provider: 'onedosh',
      account_name: data.account_name || '',
      account_number: data.account_number || '',
      bank_name: data.bank_name || 'One Dosh',
      currency: data.currency === 'NGN' ? 'NGN' : 'USD',
      routing_or_tag: data.routing_or_tag || '',
      is_active: Boolean(data.is_active),
      created_at: toIsoString(data.created_at),
      updated_at: toIsoString(data.updated_at),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function getMerchantReceivingAccount(): Promise<OneDoshPayoutAccount | null> {
  const path = 'payoutConfigs/merchant';
  try {
    const snap = await getDoc(doc(db, 'payoutConfigs', 'merchant'));
    if (!snap.exists()) return null;
    const data = snap.data();
    return {
      user_id: data.owner_uid || '',
      provider: 'onedosh',
      account_name: data.account_name || '',
      account_number: data.account_number || '',
      bank_name: data.bank_name || 'One Dosh',
      currency: data.currency === 'NGN' ? 'NGN' : 'USD',
      routing_or_tag: data.routing_or_tag || '',
      is_active: true,
      updated_at: toIsoString(data.updated_at),
    };
  } catch {
    return null;
  }
}

export async function saveOneDoshPayoutAccount(
  uid: string,
  userEmail: string | null,
  input: {
    account_name: string;
    account_number: string;
    bank_name: string;
    currency: 'USD' | 'NGN';
    routing_or_tag: string;
    is_active: boolean;
  }
): Promise<{ account: OneDoshPayoutAccount; syncedMerchantCheckout: boolean }> {
  const path = `payoutAccounts/${uid}`;
  const ref = doc(db, 'payoutAccounts', uid);

  const sanitized = {
    provider: 'onedosh' as const,
    account_name: clampStr(input.account_name, 120),
    account_number: clampStr(input.account_number.replace(/\s+/g, ''), 34),
    bank_name: clampStr(input.bank_name || 'One Dosh', 100, 'One Dosh'),
    currency: (input.currency === 'NGN' ? 'NGN' : 'USD') as 'USD' | 'NGN',
    routing_or_tag: clampStr(input.routing_or_tag, 60),
    is_active: Boolean(input.is_active),
    updated_at: serverTimestamp(),
  };

  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, sanitized);
    } else {
      await setDoc(ref, {
        user_id: uid,
        ...sanitized,
        created_at: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }

  let syncedMerchantCheckout = false;
  try {
    const merchantRef = doc(db, 'payoutConfigs', 'merchant');
    const merchantSnap = await getDoc(merchantRef);
    const merchantPayload = {
      owner_uid: uid,
      provider: 'onedosh' as const,
      account_name: sanitized.account_name,
      account_number: sanitized.account_number,
      bank_name: sanitized.bank_name,
      currency: sanitized.currency,
      routing_or_tag: sanitized.routing_or_tag,
      updated_at: serverTimestamp(),
    };
    const isAdminEmail = userEmail?.toLowerCase() === 'chukwunekefrancis521@gmail.com';
    if (!merchantSnap.exists()) {
      await setDoc(merchantRef, merchantPayload);
      syncedMerchantCheckout = true;
    } else if (merchantSnap.data().owner_uid === uid || isAdminEmail) {
      await updateDoc(merchantRef, merchantPayload);
      syncedMerchantCheckout = true;
    }
  } catch {
    syncedMerchantCheckout = false;
  }

  return {
    account: {
      user_id: uid,
      provider: 'onedosh',
      account_name: sanitized.account_name,
      account_number: sanitized.account_number,
      bank_name: sanitized.bank_name,
      currency: sanitized.currency,
      routing_or_tag: sanitized.routing_or_tag,
      is_active: sanitized.is_active,
      updated_at: new Date().toISOString(),
    },
    syncedMerchantCheckout,
  };
}

export async function ensureFreelancerProfile(user: User): Promise<FreelancerProfile> {
  const path = `freelancerProfiles/${user.uid}`;
  const ref = doc(db, 'freelancerProfiles', user.uid);

  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const data = snap.data();
      return {
        user_id: data.user_id || user.uid,
        full_name: data.full_name || user.displayName || 'Freelancer',
        specialty_title: data.specialty_title || 'Full-Stack Freelancer & Consultant',
        core_skills: data.core_skills || 'Product Strategy, UI/UX Design, React, TypeScript',
        hourly_or_project_rate: data.hourly_or_project_rate || '$125/hr',
        hourly_rate_numeric: Number(data.hourly_rate_numeric) || 125,
        currency: data.currency || 'USD',
        past_wins_and_portfolio:
          data.past_wins_and_portfolio ||
          'Delivered SaaS product redesigns and web builds with measurable conversion lift.',
      };
    }

    const starterProfile = {
      user_id: user.uid,
      full_name: clampStr(user.displayName || 'Freelancer', 120, 'Freelancer'),
      specialty_title: 'Senior Product Designer & Full-Stack Developer',
      core_skills: 'React, TypeScript, Figma, Conversion Optimization, Stripe',
      hourly_or_project_rate: '$125/hr',
      hourly_rate_numeric: 125,
      currency: 'USD',
      past_wins_and_portfolio:
        'Redesigned checkout architecture for a Series B SaaS brand, lifting conversion by 24% in 6 weeks. Built multi-tenant client portals from kickoff to launch.',
      created_at: serverTimestamp(),
      updated_at: serverTimestamp(),
    };

    await setDoc(ref, starterProfile);
    return {
      user_id: starterProfile.user_id,
      full_name: starterProfile.full_name,
      specialty_title: starterProfile.specialty_title,
      core_skills: starterProfile.core_skills,
      hourly_or_project_rate: starterProfile.hourly_or_project_rate,
      hourly_rate_numeric: starterProfile.hourly_rate_numeric,
      currency: starterProfile.currency,
      past_wins_and_portfolio: starterProfile.past_wins_and_portfolio,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveFreelancerProfileToFirestore(
  uid: string,
  profile: FreelancerProfile
): Promise<FreelancerProfile> {
  const path = `freelancerProfiles/${uid}`;
  const ref = doc(db, 'freelancerProfiles', uid);

  const sanitized = {
    full_name: clampStr(profile.full_name, 120, 'Freelancer'),
    specialty_title: clampStr(profile.specialty_title, 160, 'Independent Specialist'),
    core_skills: clampStr(profile.core_skills, 500),
    hourly_or_project_rate: clampStr(profile.hourly_or_project_rate, 80, '$125/hr'),
    hourly_rate_numeric: Math.max(0, Math.min(100000, Number(profile.hourly_rate_numeric) || 0)),
    currency: clampStr(profile.currency, 10, 'USD'),
    past_wins_and_portfolio: clampStr(profile.past_wins_and_portfolio, 4000),
    updated_at: serverTimestamp(),
  };

  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, sanitized);
    } else {
      await setDoc(ref, {
        user_id: uid,
        ...sanitized,
        created_at: serverTimestamp(),
      });
    }

    return {
      user_id: uid,
      ...sanitized,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function listUserProposals(uid: string): Promise<SavedProposal[]> {
  const path = 'proposals';
  try {
    const q = query(collection(db, path), where('user_id', '==', uid), limit(50));
    const snapshot = await getDocs(q);
    const items: SavedProposal[] = snapshot.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        user_id: data.user_id,
        job_title: data.job_title,
        client_job_description: data.client_job_description,
        tone: data.tone,
        generated_pitch: data.generated_pitch,
        generated_scope: data.generated_scope,
        generated_followup: data.generated_followup,
        createdAt: toIsoString(data.created_at),
        updatedAt: toIsoString(data.updated_at),
        status: data.status || 'Draft',
        totalInvestment: Number(data.total_investment) || 0,
        input: {
          format: data.format || 'proposal',
          clientName: data.client_name || '',
          companyName: data.company_name || '',
          projectTitle: data.job_title || '',
          briefText: data.client_job_description || '',
          pricingModel: data.pricing_model || 'milestone',
          targetBudget: data.target_budget || '',
          timeline: data.timeline || '',
          tone: data.tone || 'consultative',
          customAngle: '',
          currency: data.currency || 'USD',
        },
        content: data.structured_content as GeneratedProposalContent,
      };
    });

    items.sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
    return items;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

function sanitizeStructuredContent(content: GeneratedProposalContent): GeneratedProposalContent {
  return {
    title: clampStr(content.title, 240, 'Untitled Proposal'),
    subjectLines: (content.subjectLines || []).slice(0, 6).map((s) => clampStr(s, 300)),
    executiveSummary: clampStr(content.executiveSummary, 8000),
    clientGoalsIdentified: (content.clientGoalsIdentified || [])
      .slice(0, 10)
      .map((g) => clampStr(g, 500)),
    deliverables: (content.deliverables || []).slice(0, 15).map((d) => ({
      name: clampStr(d.name, 200),
      description: clampStr(d.description, 1000),
    })),
    milestones: (content.milestones || []).slice(0, 15).map((m) => ({
      phase: clampStr(m.phase, 150),
      scope: clampStr(m.scope, 500),
      duration: clampStr(m.duration, 100),
      feeAmount: Math.max(0, Number(m.feeAmount) || 0),
    })),
    scopeDetails: {
      inScope: (content.scopeDetails?.inScope || []).slice(0, 15).map((s) => clampStr(s, 500)),
      outOfScope: (content.scopeDetails?.outOfScope || []).slice(0, 15).map((s) => clampStr(s, 500)),
      clientResponsibilities: (content.scopeDetails?.clientResponsibilities || [])
        .slice(0, 15)
        .map((s) => clampStr(s, 500)),
      assumptions: (content.scopeDetails?.assumptions || [])
        .slice(0, 15)
        .map((s) => clampStr(s, 500)),
      pricingTiers: (content.scopeDetails?.pricingTiers || []).slice(0, 5).map((pt) => ({
        tier:
          pt.tier === 'Basic' || pt.tier === 'Standard' || pt.tier === 'Premium'
            ? pt.tier
            : 'Standard',
        label: clampStr(pt.label, 120, 'Engagement Package'),
        priceAmount: Math.max(0, Number(pt.priceAmount) || 0),
        timeline: clampStr(pt.timeline, 80, '2–4 weeks'),
        summary: clampStr(pt.summary, 400),
        deliverables: (pt.deliverables || []).slice(0, 8).map((d) => clampStr(d, 250)),
      })),
    },
    followUpMessages: (content.followUpMessages || []).slice(0, 6).map((f) => ({
      timing: clampStr(f.timing, 120),
      subject: clampStr(f.subject, 240),
      body: clampStr(f.body, 4000),
    })),
    whyWorkWithMe: clampStr(content.whyWorkWithMe, 5000),
    nextSteps: clampStr(content.nextSteps, 3000),
    fullFormattedText: clampStr(content.fullFormattedText, 30000),
  };
}

function buildFollowUpSummary(content: GeneratedProposalContent): string {
  const text = (content.followUpMessages || [])
    .map((m) => `${m.timing}\nSubject: ${m.subject}\n\n${m.body}`)
    .join('\n\n---\n\n');
  return clampStr(text, 15000);
}

export async function saveProposalToFirestore(params: {
  uid: string;
  proposalId?: string | null;
  status?: ProposalStatus;
  input: ProposalInput;
  content: GeneratedProposalContent;
  profile: FreelancerProfile;
}): Promise<SavedProposal> {
  const { uid, proposalId, status = 'Draft', input, content, profile } = params;
  const docId = proposalId || `prop_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const path = `proposals/${docId}`;
  const ref = doc(db, 'proposals', docId);

  const sanitizedContent = sanitizeStructuredContent(content);
  const totalInvestment = Math.max(
    0,
    Math.min(10000000, calculateTotalInvestment(sanitizedContent))
  );
  const jobTitle = clampStr(input.projectTitle || sanitizedContent.title, 200, 'Untitled Proposal');
  const jobDesc = clampStr(input.briefText, 15000, 'Client project brief');
  const generatedScope = clampStr(
    buildScopeMarkdownExport(sanitizedContent, input, profile),
    30000
  );
  const generatedFollowup = buildFollowUpSummary(sanitizedContent);
  const generatedPitch = clampStr(sanitizedContent.fullFormattedText, 30000);

  const payload = {
    job_title: jobTitle,
    client_name: clampStr(input.clientName, 120),
    company_name: clampStr(input.companyName, 120),
    client_job_description: jobDesc,
    tone: input.tone,
    format: input.format,
    pricing_model: input.pricingModel,
    target_budget: clampStr(input.targetBudget, 60),
    timeline: clampStr(input.timeline, 80),
    currency: clampStr(input.currency || profile.currency, 10, 'USD'),
    status,
    total_investment: totalInvestment,
    generated_pitch: generatedPitch,
    generated_scope: generatedScope,
    generated_followup: generatedFollowup,
    structured_content: sanitizedContent,
    updated_at: serverTimestamp(),
  };

  try {
    if (proposalId) {
      await updateDoc(ref, payload);
    } else {
      await setDoc(ref, {
        user_id: uid,
        ...payload,
        created_at: serverTimestamp(),
      });
    }

    const nowIso = new Date().toISOString();
    return {
      id: docId,
      user_id: uid,
      job_title: jobTitle,
      client_job_description: jobDesc,
      tone: input.tone,
      generated_pitch: generatedPitch,
      generated_scope: generatedScope,
      generated_followup: generatedFollowup,
      createdAt: nowIso,
      updatedAt: nowIso,
      status,
      input: { ...input, projectTitle: jobTitle },
      content: sanitizedContent,
      totalInvestment,
    };
  } catch (error) {
    handleFirestoreError(error, proposalId ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function updateProposalStatusInFirestore(
  proposalId: string,
  status: ProposalStatus
): Promise<void> {
  const path = `proposals/${proposalId}`;
  try {
    await updateDoc(doc(db, 'proposals', proposalId), {
      status,
      updated_at: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteProposalFromFirestore(proposalId: string): Promise<void> {
  const path = `proposals/${proposalId}`;
  try {
    await deleteDoc(doc(db, 'proposals', proposalId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
