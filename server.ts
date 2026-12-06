import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import express, { NextFunction, Request, Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type, ThinkingLevel } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(express.json({ limit: '2mb' }));

interface AuthenticatedRequest extends Request {
  authUser?: {
    uid: string;
    email: string;
  };
}

function loadFirebaseProjectId(): string {
  try {
    const raw = fs.readFileSync(path.resolve(__dirname, 'firebase-applet-config.json'), 'utf-8');
    const parsed = JSON.parse(raw) as { projectId?: string };
    return parsed.projectId || '';
  } catch {
    return '';
  }
}

const FIREBASE_PROJECT_ID = loadFirebaseProjectId();
const GOOGLE_CERTS_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';

let cachedCerts: { keys: Record<string, string>; expiresAt: number } | null = null;

async function fetchGooglePublicCerts(forceRefresh = false): Promise<Record<string, string>> {
  const now = Date.now();
  if (!forceRefresh && cachedCerts && cachedCerts.expiresAt > now) {
    return cachedCerts.keys;
  }

  const response = await fetch(GOOGLE_CERTS_URL);
  if (!response.ok) {
    throw new Error('Unable to fetch authentication verification keys.');
  }

  const keys = (await response.json()) as Record<string, string>;
  const cacheControl = response.headers.get('cache-control') || '';
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/i);
  const maxAgeSeconds = maxAgeMatch ? Number(maxAgeMatch[1]) : 3600;
  cachedCerts = {
    keys,
    expiresAt: now + Math.max(60, maxAgeSeconds) * 1000,
  };
  return keys;
}

function decodeBase64UrlJson<T>(segment: string): T {
  const normalized = segment.replace(/-/g, '+').replace(/_/g, '/');
  const padded = normalized + '='.repeat((4 - (normalized.length % 4)) % 4);
  const json = Buffer.from(padded, 'base64').toString('utf-8');
  return JSON.parse(json) as T;
}

async function verifyFirebaseIdToken(
  token: string
): Promise<{ uid: string; email: string; emailVerified: boolean }> {
  const parts = token.split('.');
  if (parts.length !== 3) {
    throw new Error('Malformed authentication token.');
  }

  const [headerB64, payloadB64, signatureB64] = parts;
  const header = decodeBase64UrlJson<{ alg?: string; kid?: string }>(headerB64);
  const payload = decodeBase64UrlJson<{
    aud?: string;
    iss?: string;
    sub?: string;
    exp?: number;
    iat?: number;
    email?: string;
    email_verified?: boolean;
  }>(payloadB64);

  if (header.alg !== 'RS256' || !header.kid) {
    throw new Error('Unsupported authentication token algorithm.');
  }

  let certs = await fetchGooglePublicCerts(false);
  let cert = certs[header.kid];
  if (!cert) {
    certs = await fetchGooglePublicCerts(true);
    cert = certs[header.kid];
  }
  if (!cert) {
    throw new Error('Authentication signing key not recognized.');
  }

  const verifier = crypto.createVerify('RSA-SHA256');
  verifier.update(`${headerB64}.${payloadB64}`);
  verifier.end();

  const sigNormalized = signatureB64.replace(/-/g, '+').replace(/_/g, '/');
  const sigPadded = sigNormalized + '='.repeat((4 - (sigNormalized.length % 4)) % 4);
  const sigBuf = Buffer.from(sigPadded, 'base64');

  if (!verifier.verify(cert, sigBuf)) {
    throw new Error('Invalid authentication signature.');
  }

  const nowSec = Math.floor(Date.now() / 1000);
  if (!payload.exp || payload.exp <= nowSec) {
    throw new Error('Authentication session expired. Please sign in again.');
  }
  if (!payload.iat || payload.iat > nowSec + 300) {
    throw new Error('Invalid authentication token issue time.');
  }
  if (FIREBASE_PROJECT_ID) {
    if (payload.aud !== FIREBASE_PROJECT_ID) {
      throw new Error('Authentication token audience mismatch.');
    }
    if (payload.iss !== `https://securetoken.google.com/${FIREBASE_PROJECT_ID}`) {
      throw new Error('Authentication token issuer mismatch.');
    }
  }
  if (!payload.sub || typeof payload.sub !== 'string') {
    throw new Error('Authentication token missing subject.');
  }

  return {
    uid: payload.sub,
    email: typeof payload.email === 'string' ? payload.email : '',
    emailVerified: Boolean(payload.email_verified),
  };
}

async function requireVerifiedAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const authHeader = req.headers.authorization || '';
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  if (!match || !match[1]) {
    res.status(401).json({ error: 'Authentication required. Please sign in to continue.' });
    return;
  }

  try {
    const verified = await verifyFirebaseIdToken(match[1].trim());
    if (!verified.emailVerified) {
      res.status(403).json({ error: 'Please verify your email address before continuing.' });
      return;
    }
    req.authUser = { uid: verified.uid, email: verified.email };
    next();
  } catch (err) {
    res.status(401).json({
      error: err instanceof Error ? err.message : 'Invalid or expired authentication session.',
    });
  }
}

function luhnCheck(digits: string): boolean {
  let sum = 0;
  let shouldDouble = false;
  for (let i = digits.length - 1; i >= 0; i--) {
    let digit = Number(digits[i]);
    if (Number.isNaN(digit)) return false;
    if (shouldDouble) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
    shouldDouble = !shouldDouble;
  }
  return sum % 10 === 0;
}

function detectCardBrand(digits: string): string {
  if (/^4/.test(digits)) return 'Visa';
  if (/^(5[1-5]|2(2[2-9][1-9]|2[3-9]|[3-6]|7[01]|720))/.test(digits)) return 'Mastercard';
  if (/^3[47]/.test(digits)) return 'American Express';
  if (/^(6011|65|64[4-9])/.test(digits)) return 'Discover';
  return 'Bank Card';
}

function parseCardExpiry(expiryRaw: string): { month: number; year: number } | null {
  const cleaned = expiryRaw.replace(/\s+/g, '');
  const match = cleaned.match(/^(\d{2})\/?(\d{2}|\d{4})$/);
  if (!match) return null;

  const month = Number(match[1]);
  let year = Number(match[2]);
  if (match[2].length === 2) {
    year += 2000;
  }

  if (month < 1 || month > 12) return null;

  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth() + 1;
  if (year < currentYear || (year === currentYear && month < currentMonth)) {
    return null;
  }
  if (year > currentYear + 25) return null;

  return { month, year };
}


function getGeminiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error(
      'GEMINI_API_KEY is not configured. Add your API key in Settings > Secrets to generate proposals.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

const proposalResponseSchema = {
  type: Type.OBJECT,
  properties: {
    title: {
      type: Type.STRING,
      description: 'Clear, client-facing title for the proposal or project scope.',
    },
    subjectLines: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description:
        'Three tailored email subject line or opening hook variations ordered from direct to consultative.',
    },
    executiveSummary: {
      type: Type.STRING,
      description:
        'Winning Cover Letter opening & body: The first 2 sentences MUST hook the client by diagnosing their exact problem from the job description. Never use banned AI clichés.',
    },
    clientGoalsIdentified: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: '3-4 specific strategic objectives extracted from the job description.',
    },
    deliverables: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          name: { type: Type.STRING, description: 'Concise deliverable name.' },
          description: {
            type: Type.STRING,
            description: 'Concrete scope and outcome of this deliverable.',
          },
        },
        required: ['name', 'description'],
      },
      description: '3-5 outcome-focused project deliverables.',
    },
    milestones: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          phase: { type: Type.STRING, description: 'Phase label, e.g. Phase 1: Discovery.' },
          scope: { type: Type.STRING, description: 'Key milestone output.' },
          duration: { type: Type.STRING, description: 'Estimated timeline window, e.g. Week 1-2.' },
          feeAmount: {
            type: Type.NUMBER,
            description: 'Numeric fee amount for this milestone (0 if hourly/TBD).',
          },
        },
        required: ['phase', 'scope', 'duration', 'feeAmount'],
      },
      description: 'Phased timeline and milestone schedule.',
    },
    scopeDetails: {
      type: Type.OBJECT,
      properties: {
        inScope: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
          description: '4-6 explicit in-scope work items included in the engagement.',
        },
        outOfScope: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
          description:
            '3-5 explicit out-of-scope exclusions to protect against scope creep (e.g. paid media spend, copywriting beyond X pages).',
        },
        clientResponsibilities: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
          description:
            '3-4 items the client must provide on time (e.g. repo access, brand assets, 48h feedback SLA).',
        },
        assumptions: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
          description: '3-4 working assumptions around revisions, communication, and kickoff.',
        },
        pricingTiers: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              tier: {
                type: Type.STRING,
                enum: ['Basic', 'Standard', 'Premium'],
                description: 'Must be exactly Basic, Standard, or Premium.',
              },
              label: {
                type: Type.STRING,
                description: 'Short package subtitle, e.g. Core Build, Full Rollout, Growth Partner.',
              },
              priceAmount: {
                type: Type.NUMBER,
                description: 'Numeric package investment amount in the target currency.',
              },
              timeline: {
                type: Type.STRING,
                description: 'Estimated delivery timeline for this tier, e.g. 2 weeks.',
              },
              summary: {
                type: Type.STRING,
                description: 'One-sentence positioning summary for this tier.',
              },
              deliverables: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: '3-4 key deliverables included in this pricing tier.',
              },
            },
            required: ['tier', 'label', 'priceAmount', 'timeline', 'summary', 'deliverables'],
          },
          description: 'Exactly 3 tiered pricing options ordered Basic, Standard, and Premium.',
        },
      },
      required: ['inScope', 'outOfScope', 'clientResponsibilities', 'assumptions', 'pricingTiers'],
      description: 'Structured Scope of Work boundaries, assumptions, and 3 pricing options.',
    },
    followUpMessages: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          timing: {
            type: Type.STRING,
            description: 'First item MUST be "Day 3 · 3-Day Follow-Up Script".',
          },
          subject: {
            type: Type.STRING,
            description: 'Short, natural follow-up email subject line.',
          },
          body: {
            type: Type.STRING,
            description: 'Short, polite follow-up message ready to send if the client has not replied.',
          },
        },
        required: ['timing', 'subject', 'body'],
      },
      description:
        'First entry must be the 3-Day Follow-Up Script (short, polite check-in if client has not replied), optionally followed by Day 7 and Day 14.',
    },
    whyWorkWithMe: {
      type: Type.STRING,
      description:
        'Relevant past wins and skills woven directly from the freelancer profile to prove credibility for this specific project.',
    },
    nextSteps: {
      type: Type.STRING,
      description: 'Must end with a clear, low-friction question inviting a reply.',
    },
    fullFormattedText: {
      type: Type.STRING,
      description:
        'Complete, ready-to-send Winning Cover Letter combining the 2-sentence problem hook, relevant past wins, concise plan, and low-friction closing question with zero AI clichés.',
    },
  },
  required: [
    'title',
    'subjectLines',
    'executiveSummary',
    'clientGoalsIdentified',
    'deliverables',
    'milestones',
    'scopeDetails',
    'followUpMessages',
    'whyWorkWithMe',
    'nextSteps',
    'fullFormattedText',
  ],
};

async function withRetry<T>(fn: () => Promise<T>, retries = 2): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      return await fn();
    } catch (err: unknown) {
      lastError = err;
      const status = (err as { status?: number })?.status;
      if (status && status >= 400 && status < 500 && status !== 429) {
        throw err;
      }
      if (attempt < retries) {
        await new Promise((resolve) => setTimeout(resolve, 600 * (attempt + 1)));
      }
    }
  }
  throw lastError;
}

function formatGeminiError(err: unknown): { status: number; message: string } {
  const errorObj = err as { status?: number; message?: string };
  const msg = errorObj?.message || 'Failed to communicate with Gemini API.';
  const status = errorObj?.status || 500;

  if (msg.includes('API_KEY_INVALID') || status === 400) {
    return {
      status: 400,
      message: 'API key appears invalid. Please verify GEMINI_API_KEY in Settings > Secrets.',
    };
  }
  if (msg.includes('PERMISSION_DENIED') || status === 403) {
    return {
      status: 403,
      message: 'Permission denied by Gemini API. Check your key permissions in Settings > Secrets.',
    };
  }
  if (msg.includes('RESOURCE_EXHAUSTED') || status === 429) {
    return {
      status: 429,
      message: 'Rate limit reached. Please wait a moment and try again.',
    };
  }
  return { status, message: msg };
}

app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

app.get('/api/payments/config', (_req, res) => {
  const stripeKey = process.env.STRIPE_SECRET_KEY?.trim() || '';
  const stripeConfigured = Boolean(stripeKey && stripeKey !== 'sk_test_...' && !stripeKey.includes('your_'));
  res.json({ stripeConfigured });
});

app.post('/api/payments/charge', requireVerifiedAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const authUser = req.authUser!;
    const { billingCycle, cardholderName, cardNumber, expiry, cvc } = req.body as {
      billingCycle?: string;
      cardholderName?: string;
      cardNumber?: string;
      expiry?: string;
      cvc?: string;
    };

    if (billingCycle !== 'monthly' && billingCycle !== 'yearly') {
      res.status(400).json({ error: 'Select either the Monthly ($12) or Yearly ($45) Pro plan.' });
      return;
    }

    const cleanName = typeof cardholderName === 'string' ? cardholderName.trim() : '';
    if (cleanName.length < 2 || cleanName.length > 120) {
      res.status(400).json({ error: 'Enter the cardholder name printed on your bank card.' });
      return;
    }

    const digits = typeof cardNumber === 'string' ? cardNumber.replace(/[\s-]/g, '') : '';
    if (!/^\d{13,19}$/.test(digits) || !luhnCheck(digits)) {
      res.status(400).json({ error: 'Enter a valid bank card number.' });
      return;
    }

    const parsedExpiry = typeof expiry === 'string' ? parseCardExpiry(expiry) : null;
    if (!parsedExpiry) {
      res.status(400).json({ error: 'Enter a valid future expiration date (MM/YY).' });
      return;
    }

    const cleanCvc = typeof cvc === 'string' ? cvc.trim() : '';
    const cardBrand = detectCardBrand(digits);
    const expectedCvcRegex = cardBrand === 'American Express' ? /^\d{4}$/ : /^\d{3,4}$/;
    if (!expectedCvcRegex.test(cleanCvc)) {
      res.status(400).json({ error: 'Enter a valid 3- or 4-digit card security code (CVC).' });
      return;
    }

    const amountUsd = billingCycle === 'monthly' ? 12 : 45;
    const amountCents = amountUsd * 100;
    const cardLast4 = digits.slice(-4);
    const stripeKey = process.env.STRIPE_SECRET_KEY?.trim() || '';
    const stripeConfigured = Boolean(
      stripeKey && stripeKey !== 'sk_test_...' && !stripeKey.includes('your_')
    );

    if (stripeConfigured) {
      const pmBody = new URLSearchParams({
        type: 'card',
        'card[number]': digits,
        'card[exp_month]': String(parsedExpiry.month),
        'card[exp_year]': String(parsedExpiry.year),
        'card[cvc]': cleanCvc,
        'billing_details[name]': cleanName,
      });
      if (authUser.email) {
        pmBody.set('billing_details[email]', authUser.email);
      }

      const pmRes = await fetch('https://api.stripe.com/v1/payment_methods', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${stripeKey}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: pmBody.toString(),
      });
      const pmJson = (await pmRes.json()) as {
        id?: string;
        card?: { brand?: string; last4?: string };
        error?: { message?: string };
      };
      if (!pmRes.ok || !pmJson.id) {
        res.status(402).json({
          error: pmJson.error?.message || 'Bank card was declined. Check card details and try again.',
        });
        return;
      }

      const piBody = new URLSearchParams({
        amount: String(amountCents),
        currency: 'usd',
        payment_method: pmJson.id,
        confirm: 'true',
        'automatic_payment_methods[enabled]': 'true',
        'automatic_payment_methods[allow_redirects]': 'never',
        description: `PitchCraft AI Pro (${billingCycle})`,
        'metadata[user_id]': authUser.uid,
        'metadata[billing_cycle]': billingCycle,
      });

      const piRes = await fetch('https://api.stripe.com/v1/payment_intents', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${stripeKey}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: piBody.toString(),
      });
      const piJson = (await piRes.json()) as {
        id?: string;
        status?: string;
        error?: { message?: string };
      };

      if (!piRes.ok || !piJson.id || piJson.status !== 'succeeded') {
        res.status(402).json({
          error:
            piJson.error?.message ||
            'Card authorization failed or requires 3D Secure verification. Please try another card.',
        });
        return;
      }

      const safePaymentId = `pay_${piJson.id.replace(/[^a-zA-Z0-9_-]/g, '_')}`.slice(0, 120);
      const stripeBrandRaw = pmJson.card?.brand || cardBrand;
      const stripeBrand =
        stripeBrandRaw.charAt(0).toUpperCase() + stripeBrandRaw.slice(1).toLowerCase();

      res.json({
        payment: {
          paymentId: safePaymentId,
          plan: 'pro',
          billingCycle,
          amountUsd,
          currency: 'USD',
          cardBrand: stripeBrand.slice(0, 30),
          cardLast4: pmJson.card?.last4 || cardLast4,
          cardholderName: cleanName,
          paymentMode: 'stripe',
          status: 'paid',
        },
      });
      return;
    }

    const sandboxId = `pay_sbx_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
    res.json({
      payment: {
        paymentId: sandboxId,
        plan: 'pro',
        billingCycle,
        amountUsd,
        currency: 'USD',
        cardBrand,
        cardLast4,
        cardholderName: cleanName,
        paymentMode: 'sandbox',
        status: 'paid',
      },
    });
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Unable to process bank card payment.',
    });
  }
});

app.post('/api/payments/onedosh-transfer', requireVerifiedAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const { billingCycle, senderName, transferReference, receivingAccountLast4 } = req.body as {
      billingCycle?: string;
      senderName?: string;
      transferReference?: string;
      receivingAccountLast4?: string;
    };

    if (billingCycle !== 'monthly' && billingCycle !== 'yearly') {
      res.status(400).json({ error: 'Select either the Monthly ($12) or Yearly ($45) Pro plan.' });
      return;
    }

    const cleanSender = typeof senderName === 'string' ? senderName.trim() : '';
    if (cleanSender.length < 2 || cleanSender.length > 120) {
      res.status(400).json({ error: 'Enter the sender name used on your One Dosh transfer.' });
      return;
    }

    const cleanRef = typeof transferReference === 'string' ? transferReference.trim() : '';
    if (cleanRef.length < 5 || cleanRef.length > 80) {
      res.status(400).json({
        error: 'Enter your One Dosh bank transfer reference or transaction ID (min 5 characters).',
      });
      return;
    }

    const last4Clean =
      typeof receivingAccountLast4 === 'string' && /^\d{4}$/.test(receivingAccountLast4.trim())
        ? receivingAccountLast4.trim()
        : '0000';

    const amountUsd = billingCycle === 'monthly' ? 12 : 45;
    const paymentId = `pay_od_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;

    res.json({
      payment: {
        paymentId,
        plan: 'pro',
        billingCycle,
        amountUsd,
        currency: 'USD',
        cardBrand: 'One Dosh Transfer',
        cardLast4: last4Clean,
        cardholderName: cleanSender,
        paymentMode: 'onedosh_transfer',
        status: 'paid',
      },
    });
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Unable to confirm One Dosh bank transfer.',
    });
  }
});

app.post('/api/proposals/generate', requireVerifiedAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const { input, profile } = req.body;
    const jobDescription =
      typeof input?.briefText === 'string'
        ? input.briefText
        : typeof req.body?.client_job_description === 'string'
          ? req.body.client_job_description
          : '';
    const jobTitle =
      typeof input?.projectTitle === 'string'
        ? input.projectTitle
        : typeof req.body?.job_title === 'string'
          ? req.body.job_title
          : 'Proposed Engagement';
    const selectedTone = input?.tone || req.body?.tone || 'consultative';
    const selectedFormat = input?.format || 'proposal';

    if (!jobDescription.trim()) {
      res.status(400).json({ error: 'Please paste a client job description before generating.' });
      return;
    }

    const ai = getGeminiClient();

    const formatGuidance: Record<string, string> = {
      proposal:
        'Full Client Proposal: Thorough, persuasive, structured with a clear opening pitch, deliverables, phased milestones, and commercial confidence.',
      scope:
        'Structured Project Scope (SOW): Emphasize crisp boundaries, explicit deliverables, out-of-scope exclusions, acceptance criteria, client dependencies, and milestone gates.',
      job_bid:
        'Upwork / Job Marketplace Bid: Lead immediately with a sharp diagnosis of their job description (never "I saw your job post"), prove relevance in 2 sentences, outline a crisp 3-step plan, and end with a reply-inviting question.',
      cold_email:
        'Cold Outreach Email: Ultra-concise (120-180 words in fullFormattedText), personalized observation, concrete outcome hypothesis, zero fluff, low-friction CTA.',
      follow_up:
        'Follow-Up Note: Polite, high-value nudge (90-140 words in fullFormattedText) that adds a fresh micro-insight or timeline reminder without sounding pushy.',
    };

    const toneGuidance: Record<string, string> = {
      direct:
        'Direct & Confident: crisp, authoritative, action-first, concrete deliverables with zero hesitation.',
      consultative:
        'Consultative & Expert: trusted senior advisor diagnosing root causes, business impact, and measurable ROI.',
      short_punchy:
        'Short & Punchy: tight sentences, zero fluff, high-signal opening hook, ultra-scannable.',
      executive: 'Boardroom-ready: strategic framing, business metrics, polished formal cadence.',
      collaborative: 'Warm, transparent partner: approachable, clear communication cadence.',
    };

    const systemInstruction = `You are a senior freelance proposal strategist and commercial scope architect.
Combine the freelancer's saved profile (specialty, core skills, rate positioning, and past wins) with the client's job description and selected tone to return structured JSON organized into 3 clean tabs:

TAB 1 — WINNING COVER LETTER (executiveSummary, whyWorkWithMe, nextSteps, fullFormattedText, subjectLines, clientGoalsIdentified):
- Hook the client in the VERY FIRST 2 SENTENCES by diagnosing their exact problem from the job description.
- Highlight 1–2 relevant past wins and concrete skills from the freelancer's saved profile.
- End with a specific, low-friction question (e.g., asking about a quick technical detail or sharing a 10-minute walkthrough).
- STRICTLY BAN robotic AI clichés and filler phrases. NEVER use: "I am thrilled to apply", "I hope this finds you well", "delve", "testament", "elevate your brand", "synergy", "leverage cutting-edge", "game-changer", "look no further", or "in today's fast-paced digital landscape".

TAB 2 — SCOPE OF WORK & MILESTONES (deliverables, milestones, scopeDetails with pricingTiers):
- Provide a structured project breakdown with deliverables, estimated timeline, In-Scope items, Out-of-Scope exclusions, Client Responsibilities, and Assumptions.
- Provide exactly 3 pricing options in scopeDetails.pricingTiers: "Basic", "Standard", and "Premium", anchored realistically to the client's target budget (or the freelancer's rate if budget is unspecified, e.g. Basic ~0.7x, Standard ~1.0x, Premium ~1.45x).
- If a target budget is numeric (e.g. "$6,500"), split the Standard milestones so their feeAmount values sum cleanly to that target budget.

TAB 3 — 3-DAY FOLLOW-UP SCRIPT (followUpMessages):
- followUpMessages[0] MUST be the "Day 3 · 3-Day Follow-Up Script": a short (3–5 sentences), polite, low-pressure message to send if the client hasn't replied after 3 days, referencing one concrete detail from their project. Optionally include Day 7 and Day 14 as items 2 and 3.

In "fullFormattedText", write the complete ready-to-send Winning Cover Letter (opening 2-sentence hook, past wins proof, brief execution plan, low-friction closing question, and sign-off) without wrapping it in markdown code blocks.`;

    const prompt = `Generate the 3-tab structured response (Tab 1: Winning Cover Letter, Tab 2: Scope of Work & Milestones with Basic/Standard/Premium pricing, Tab 3: 3-Day Follow-Up Script) using the combined freelancer profile, client job description, and tone below.

PRIMARY OUTPUT FOCUS:
${formatGuidance[selectedFormat] || formatGuidance.proposal}

TONE CALIBRATION:
${toneGuidance[selectedTone] || toneGuidance.consultative}

FREELANCER PROFILE (MUST WEAVE INTO PITCH & CREDIBILITY):
- Full Name: ${profile?.full_name || 'Independent Consultant'}
- Bio & Specialty Title: ${profile?.specialty_title || 'Specialist Consultant'}
- Core Skills: ${profile?.core_skills || 'Full-stack delivery, strategy, and implementation'}
- Rate Positioning: ${profile?.hourly_or_project_rate || `${input?.currency || profile?.currency || 'USD'} ${profile?.hourly_rate_numeric || 125}/hr`}
- Past Wins & Portfolio: ${profile?.past_wins_and_portfolio || 'Delivered measurable client outcomes across SaaS and digital products.'}

CLIENT & PROJECT BRIEF:
- Job Title: ${jobTitle || 'Proposed Engagement'}
- Client Contact: ${input?.clientName || 'Client Team'}
- Company: ${input?.companyName || 'Prospective Client'}
- Pricing Structure: ${input?.pricingModel || 'milestone'}
- Target Budget / Rate: ${input?.targetBudget || 'To be scoped'}
- Desired Timeline: ${input?.timeline || '4 weeks'}
- Currency: ${input?.currency || profile?.currency || 'USD'}
- Specific Angle to Emphasize: ${input?.customAngle || 'None specified'}

CLIENT JOB DESCRIPTION:
"""
${jobDescription.trim()}
"""`;

    const response = await withRetry(() =>
      ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          systemInstruction,
          responseMimeType: 'application/json',
          responseSchema: proposalResponseSchema,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      })
    );

    const rawText = response.text;
    if (!rawText) {
      throw new Error('Model returned an empty response.');
    }

    const parsed = JSON.parse(rawText);
    res.json({ proposal: parsed });
  } catch (err) {
    const formatted = formatGeminiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

app.post('/api/proposals/refine', requireVerifiedAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const { currentContent, instruction, input, profile } = req.body;
    if (!currentContent || !instruction || typeof instruction !== 'string') {
      res.status(400).json({ error: 'Current proposal content and a refinement instruction are required.' });
      return;
    }

    const ai = getGeminiClient();

    const systemInstruction = `You are an expert freelance proposal and scope editor. Apply the requested refinement precisely while keeping pricing math consistent, scope boundaries clear, and prose natural without buzzwords or AI clichés.`;

    const prompt = `Refine the existing proposal, project scope, and follow-up sequence JSON based on the user's instruction.

REFINEMENT INSTRUCTION:
"${instruction.trim()}"

CONTEXT:
- Format: ${input?.format || 'proposal'}
- Currency: ${input?.currency || profile?.currency || 'USD'}
- Freelancer: ${profile?.full_name || 'Independent Consultant'} (${profile?.specialty_title || 'Specialist'})

EXISTING JSON:
${JSON.stringify(currentContent, null, 2)}

Return the complete updated JSON object matching the schema.`;

    const response = await withRetry(() =>
      ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          systemInstruction,
          responseMimeType: 'application/json',
          responseSchema: proposalResponseSchema,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      })
    );

    const rawText = response.text;
    if (!rawText) {
      throw new Error('Model returned an empty response during refinement.');
    }

    const parsed = JSON.parse(rawText);
    res.json({ proposal: parsed });
  } catch (err) {
    const formatted = formatGeminiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`PitchCraft AI server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
