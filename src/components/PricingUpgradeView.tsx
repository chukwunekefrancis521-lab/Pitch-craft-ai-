import React, { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  CreditCard,
  Landmark,
  Lock,
  ShieldCheck,
} from 'lucide-react';
import { auth } from '../lib/firebase';
import {
  ChargePaymentReceipt,
  recordProUpgradeInFirestore,
} from '../services/firestoreService';
import {
  BillingCycle,
  OneDoshPayoutAccount,
  PlanTier,
  UserAccount,
} from '../types/proposal';

type PaymentMethodTab = 'card' | 'onedosh';

interface PricingUpgradeViewProps {
  creditsRemaining: number;
  planTier: PlanTier;
  userEmail: string | null;
  userAccount?: UserAccount | null;
  receivingAccount?: OneDoshPayoutAccount | null;
  justExhaustedTrial?: boolean;
  onUpgradeSuccess: (updatedFields: Partial<UserAccount>) => void;
  onStartFree?: () => void;
  compact?: boolean;
}

function formatCardNumberInput(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 19);
  return digits.replace(/(\d{4})(?=\d)/g, '$1 ');
}

function formatExpiryInput(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 4);
  if (digits.length >= 3) {
    return `${digits.slice(0, 2)}/${digits.slice(2)}`;
  }
  return digits;
}

function detectCardBrandClient(digits: string): string {
  if (/^4/.test(digits)) return 'Visa';
  if (/^(5[1-5]|2(2[2-9][1-9]|2[3-9]|[3-6]|7[01]|720))/.test(digits)) return 'Mastercard';
  if (/^3[47]/.test(digits)) return 'Amex';
  if (/^(6011|65|64[4-9])/.test(digits)) return 'Discover';
  return '';
}

export const PricingUpgradeView: React.FC<PricingUpgradeViewProps> = ({
  creditsRemaining,
  planTier,
  userEmail,
  userAccount,
  receivingAccount,
  justExhaustedTrial = false,
  onUpgradeSuccess,
  onStartFree,
  compact = false,
}) => {
  const [billingCycle, setBillingCycle] = useState<BillingCycle>('monthly');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethodTab>('card');
  const [stripeConfigured, setStripeConfigured] = useState<boolean | null>(null);

  // Bank Card state (kept strictly in ephemeral form state, never persisted)
  const [cardholderName, setCardholderName] = useState(
    userAccount?.display_name && userAccount.display_name !== 'Freelancer'
      ? userAccount.display_name
      : ''
  );
  const [cardNumber, setCardNumber] = useState('');
  const [expiry, setExpiry] = useState('');
  const [cvc, setCvc] = useState('');

  // One Dosh Bank Transfer state
  const [senderName, setSenderName] = useState(
    userAccount?.display_name && userAccount.display_name !== 'Freelancer'
      ? userAccount.display_name
      : ''
  );
  const [transferReference, setTransferReference] = useState('');
  const [copiedField, setCopiedField] = useState<string | null>(null);

  const [isProcessing, setIsProcessing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetch('/api/payments/config')
      .then((res) => (res.ok ? res.json() : { stripeConfigured: false }))
      .then((data: { stripeConfigured?: boolean }) => {
        if (active) setStripeConfigured(Boolean(data.stripeConfigured));
      })
      .catch(() => {
        if (active) setStripeConfigured(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const proPrice = billingCycle === 'monthly' ? '$12' : '$45';
  const proPeriod = billingCycle === 'monthly' ? '/ month' : '/ year';
  const isFreePlan = planTier === 'free';
  const isPaywalled = isFreePlan && creditsRemaining <= 0;
  const cleanCardDigits = cardNumber.replace(/\D/g, '');
  const detectedBrand = detectCardBrandClient(cleanCardDigits);
  const hasMerchantOneDosh = Boolean(receivingAccount?.account_number);

  const handleCopy = async (value: string, key: string) => {
    await navigator.clipboard.writeText(value);
    setCopiedField(key);
    setTimeout(() => setCopiedField((prev) => (prev === key ? null : prev)), 1800);
  };

  const handleFillSandboxCard = () => {
    if (!cardholderName.trim()) {
      setCardholderName(userAccount?.display_name || 'Alex Rivera');
    }
    setCardNumber('4242 4242 4242 4242');
    setExpiry('12/28');
    setCvc('424');
    setErrorMessage(null);
  };

  const handleBankCardSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isProcessing) return;

    const currentUser = auth.currentUser;
    if (!currentUser) {
      setErrorMessage('Please sign in again before completing your payment.');
      return;
    }

    setErrorMessage(null);
    setIsProcessing(true);

    try {
      const idToken = await currentUser.getIdToken();
      const response = await fetch('/api/payments/charge', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          billingCycle,
          cardholderName,
          cardNumber: cleanCardDigits,
          expiry,
          cvc,
        }),
      });

      const data = (await response.json()) as {
        payment?: ChargePaymentReceipt;
        error?: string;
      };

      if (!response.ok || !data.payment) {
        throw new Error(data.error || 'Bank card payment could not be completed.');
      }

      const updatedFields = await recordProUpgradeInFirestore(currentUser.uid, data.payment);

      // Clear sensitive ephemeral card fields immediately
      setCardNumber('');
      setExpiry('');
      setCvc('');

      onUpgradeSuccess(updatedFields);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to process bank card payment.'
      );
    } finally {
      setIsProcessing(false);
    }
  };

  const handleOneDoshSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isProcessing || !receivingAccount) return;

    const currentUser = auth.currentUser;
    if (!currentUser) {
      setErrorMessage('Please sign in again before confirming your transfer.');
      return;
    }

    setErrorMessage(null);
    setIsProcessing(true);

    try {
      const idToken = await currentUser.getIdToken();
      const acctDigits = receivingAccount.account_number.replace(/\D/g, '');
      const receivingLast4 =
        acctDigits.length >= 4 ? acctDigits.slice(-4) : '0000';

      const response = await fetch('/api/payments/onedosh-transfer', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          billingCycle,
          senderName,
          transferReference,
          receivingAccountLast4: receivingLast4,
        }),
      });

      const data = (await response.json()) as {
        payment?: ChargePaymentReceipt;
        error?: string;
      };

      if (!response.ok || !data.payment) {
        throw new Error(data.error || 'Could not record One Dosh bank transfer.');
      }

      const updatedFields = await recordProUpgradeInFirestore(currentUser.uid, data.payment);
      setTransferReference('');
      onUpgradeSuccess(updatedFields);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to confirm One Dosh bank transfer.'
      );
    } finally {
      setIsProcessing(false);
    }
  };

  if (planTier === 'pro') {
    return (
      <div className="max-w-2xl bg-white dark:bg-slate-900 border-2 border-indigo-600 dark:border-indigo-500 rounded-xl p-6 sm:p-8 space-y-5">
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
              <ShieldCheck className="w-4 h-4" />
              <span>Pro Plan Active · Unlimited Tools Unlocked</span>
            </div>
            <h2 className="font-display text-2xl font-semibold text-slate-900 dark:text-white tracking-tight">
              You have full access to PitchCraft AI
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              Unlimited proposals, AI scope refinements, PDF exports, saved pipeline, and rate
              calculator are unlocked for {userEmail || 'your account'}.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 p-4 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs">
          <div>
            <p className="text-slate-500 dark:text-slate-400">Billing Tier</p>
            <p className="font-semibold text-slate-900 dark:text-white mt-0.5 capitalize">
              Pro ({userAccount?.billing_cycle || 'monthly'})
            </p>
          </div>
          <div>
            <p className="text-slate-500 dark:text-slate-400">Payment Method</p>
            <p className="font-mono tabular-nums font-semibold text-slate-900 dark:text-white mt-0.5">
              {userAccount?.card_brand || 'Bank Card'} ·•••{' '}
              {userAccount?.card_last4 || '••••'}
            </p>
          </div>
          <div>
            <p className="text-slate-500 dark:text-slate-400">Receipt Reference</p>
            <p className="font-mono text-slate-700 dark:text-slate-300 mt-0.5 truncate">
              {userAccount?.payment_reference || 'Verified'}
            </p>
          </div>
        </div>

        {onStartFree && (
          <button
            type="button"
            onClick={onStartFree}
            className="h-11 px-5 bg-indigo-600 hover:bg-indigo-700 dark:bg-indigo-500 dark:hover:bg-indigo-400 text-white text-sm font-medium rounded-lg transition-colors cursor-pointer"
          >
            Enter Proposal Studio
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {isPaywalled && (
        <div
          role="status"
          className="p-4 sm:p-5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 space-y-1.5"
        >
          <div className="flex items-center gap-2 text-xs font-semibold text-amber-900 dark:text-amber-200">
            <Lock className="w-4 h-4 shrink-0" />
            <span>3 Free Trials Completed · Payment Required to Continue</span>
          </div>
          <p className="text-xs sm:text-sm text-amber-900/90 dark:text-amber-100/90 leading-relaxed">
            {justExhaustedTrial
              ? 'Your 3rd free proposal was generated and saved to your account. Pay below with your bank card or One Dosh transfer to unlock unlimited access to PitchCraft AI.'
              : 'You have used all 3 free trial proposals. Complete your Pro payment below to unlock the app and access unlimited tools.'}
          </p>
        </div>
      )}

      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <h2 className="font-display text-2xl font-semibold text-slate-900 dark:text-white tracking-tight">
            {isPaywalled
              ? 'Complete payment to unlock PitchCraft AI'
              : 'Upgrade to PitchCraft Pro'}
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Choose Monthly ($12/mo) or Annual ($45/yr) and pay with a bank card or One Dosh
            transfer.
          </p>
        </div>

        <div
          className="inline-flex items-center p-1 bg-slate-100 dark:bg-slate-800 rounded-lg self-start sm:self-auto"
          role="group"
          aria-label="Billing frequency"
        >
          <button
            type="button"
            onClick={() => {
              setBillingCycle('monthly');
              setErrorMessage(null);
            }}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              billingCycle === 'monthly'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Monthly ($12/mo)
          </button>
          <button
            type="button"
            onClick={() => {
              setBillingCycle('yearly');
              setErrorMessage(null);
            }}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              billingCycle === 'yearly'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Yearly ($45/yr · Save 69%)
          </button>
        </div>
      </div>

      <div
        className={`grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch ${
          compact ? '' : 'max-w-5xl'
        }`}
      >
        {/* Left: Plan Comparison */}
        <div className="lg:col-span-5 flex flex-col gap-5">
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
            <div className="flex items-baseline justify-between gap-4">
              <div>
                <h3 className="text-base font-semibold text-slate-900 dark:text-white">Free</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  3 proposals total
                </p>
              </div>
              <span className="font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
                $0
              </span>
            </div>

            <div className="text-xs font-mono tabular-nums text-slate-600 dark:text-slate-300 pt-2 border-t border-slate-100 dark:border-slate-800">
              {creditsRemaining > 0
                ? `${creditsRemaining} of 3 free trial credits remaining`
                : '0 of 3 free trial credits remaining (Trial ended)'}
            </div>

            {onStartFree && creditsRemaining > 0 && (
              <button
                type="button"
                onClick={onStartFree}
                className="w-full h-10 px-4 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer"
              >
                Continue Free Trial ({creditsRemaining} left)
              </button>
            )}
          </section>

          <section className="flex-1 bg-white dark:bg-slate-900 border-2 border-indigo-600 dark:border-indigo-500 rounded-xl p-6 flex flex-col justify-between space-y-5">
            <div className="space-y-4">
              <div className="flex items-baseline justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                    Pro Plan
                  </p>
                  <h3 className="text-lg font-semibold text-slate-900 dark:text-white mt-0.5">
                    Unlimited Access
                  </h3>
                </div>
                <div className="text-right">
                  <span className="font-mono text-3xl font-bold tabular-nums text-slate-900 dark:text-white">
                    {proPrice}
                  </span>
                  <span className="text-xs text-slate-500 dark:text-slate-400"> {proPeriod}</span>
                  <p className="text-xs font-mono tabular-nums text-indigo-600 dark:text-indigo-400 mt-0.5">
                    {billingCycle === 'monthly'
                      ? 'or $45 / year (Save 69%)'
                      : '$3.75 / mo · billed yearly'}
                  </p>
                </div>
              </div>

              <ul className="space-y-2.5 pt-3 border-t border-slate-100 dark:border-slate-800 text-sm text-slate-700 dark:text-slate-300">
                <li className="flex items-center gap-2.5">
                  <Check className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
                  <span>Unlimited proposals, scopes &amp; follow-up scripts</span>
                </li>
                <li className="flex items-center gap-2.5">
                  <Check className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
                  <span>PDF scope export &amp; Basic / Standard / Premium pricing</span>
                </li>
                <li className="flex items-center gap-2.5">
                  <Check className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
                  <span>AI Quick Refine, Rate Calculator &amp; Saved Pipeline</span>
                </li>
              </ul>
            </div>

            {hasMerchantOneDosh && receivingAccount && (
              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                Merchant payout account linked: One Dosh ({receivingAccount.account_name})
              </div>
            )}
          </section>
        </div>

        {/* Right: Bank Card & One Dosh Checkout */}
        <section className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 sm:p-7 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
            <div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                Checkout · {proPrice} {proPeriod}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {userEmail ? `Activating Pro for ${userEmail}` : 'Instant workspace unlock'}
              </p>
            </div>

            <div className="inline-flex items-center p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
              <button
                type="button"
                onClick={() => {
                  setPaymentMethod('card');
                  setErrorMessage(null);
                }}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  paymentMethod === 'card'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <CreditCard className="w-3.5 h-3.5" />
                Bank Card
              </button>
              <button
                type="button"
                onClick={() => {
                  setPaymentMethod('onedosh');
                  setErrorMessage(null);
                }}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  paymentMethod === 'onedosh'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Landmark className="w-3.5 h-3.5" />
                One Dosh Transfer
              </button>
            </div>
          </div>

          {paymentMethod === 'card' ? (
            <form onSubmit={handleBankCardSubmit} className="space-y-4">
              {stripeConfigured === false && (
                <div className="p-3 rounded-lg bg-indigo-50/70 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-900 flex flex-wrap items-center justify-between gap-2 text-xs text-indigo-900 dark:text-indigo-200">
                  <span>
                    Preview Sandbox Card Mode active (add STRIPE_SECRET_KEY for live charges).
                  </span>
                  <button
                    type="button"
                    onClick={handleFillSandboxCard}
                    className="font-semibold underline hover:no-underline cursor-pointer whitespace-nowrap"
                  >
                    Fill Test Card
                  </button>
                </div>
              )}

              <div>
                <label
                  htmlFor="cardholder-name"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                >
                  Cardholder Name
                </label>
                <input
                  id="cardholder-name"
                  type="text"
                  required
                  autoComplete="cc-name"
                  value={cardholderName}
                  onChange={(e) => setCardholderName(e.target.value)}
                  placeholder="Name printed on your bank card"
                  className="w-full h-10 px-3 text-sm border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-600/20 focus:border-indigo-600"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label
                    htmlFor="card-number"
                    className="text-xs font-medium text-slate-700 dark:text-slate-300"
                  >
                    Bank Card Number
                  </label>
                  {detectedBrand && (
                    <span className="text-xs font-mono font-medium text-indigo-600 dark:text-indigo-400">
                      {detectedBrand}
                    </span>
                  )}
                </div>
                <input
                  id="card-number"
                  type="text"
                  inputMode="numeric"
                  required
                  autoComplete="cc-number"
                  value={cardNumber}
                  onChange={(e) => setCardNumber(formatCardNumberInput(e.target.value))}
                  placeholder="1234 5678 9012 3456"
                  className="w-full h-10 px-3 text-sm font-mono tabular-nums border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-600/20 focus:border-indigo-600"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="card-expiry"
                    className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                  >
                    Expiry (MM/YY)
                  </label>
                  <input
                    id="card-expiry"
                    type="text"
                    inputMode="numeric"
                    required
                    autoComplete="cc-exp"
                    value={expiry}
                    onChange={(e) => setExpiry(formatExpiryInput(e.target.value))}
                    placeholder="12/28"
                    className="w-full h-10 px-3 text-sm font-mono tabular-nums border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-600/20 focus:border-indigo-600"
                  />
                </div>

                <div>
                  <label
                    htmlFor="card-cvc"
                    className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                  >
                    Security Code (CVC)
                  </label>
                  <input
                    id="card-cvc"
                    type="password"
                    inputMode="numeric"
                    maxLength={4}
                    required
                    autoComplete="cc-csc"
                    value={cvc}
                    onChange={(e) => setCvc(e.target.value.replace(/\D/g, '').slice(0, 4))}
                    placeholder="123"
                    className="w-full h-10 px-3 text-sm font-mono tabular-nums border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-600/20 focus:border-indigo-600"
                  />
                </div>
              </div>

              {errorMessage && (
                <div
                  role="alert"
                  className="p-3 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300"
                >
                  {errorMessage}
                </div>
              )}

              <button
                type="submit"
                disabled={isProcessing}
                className="w-full h-11 px-4 bg-indigo-600 hover:bg-indigo-700 dark:bg-indigo-500 dark:hover:bg-indigo-400 disabled:opacity-60 text-white text-sm font-medium rounded-lg transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
              >
                <CreditCard className="w-4 h-4" />
                {isProcessing
                  ? 'Authorizing Bank Card...'
                  : `Pay ${proPrice}${billingCycle === 'monthly' ? '/mo' : '/yr'} & Unlock Pro`}
              </button>

              <p className="text-[11px] text-slate-500 dark:text-slate-400 text-center">
                Full card numbers and security codes are never stored in PitchCraft AI.
              </p>
            </form>
          ) : (
            <form onSubmit={handleOneDoshSubmit} className="space-y-4">
              {hasMerchantOneDosh && receivingAccount ? (
                <>
                  <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-2.5 text-xs">
                    <p className="font-semibold text-slate-900 dark:text-white">
                      Send {proPrice} USD via One Dosh / Bank Transfer to:
                    </p>
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-slate-500 dark:text-slate-400">Account Name</span>
                      <span className="font-semibold text-slate-900 dark:text-white">
                        {receivingAccount.account_name}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-slate-500 dark:text-slate-400">
                        Bank Account Number
                      </span>
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono font-semibold tabular-nums text-slate-900 dark:text-white">
                          {receivingAccount.account_number}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            void handleCopy(receivingAccount.account_number, 'merchant-acct')
                          }
                          className="p-1 text-slate-400 hover:text-indigo-600 cursor-pointer"
                          aria-label="Copy receiving account number"
                        >
                          {copiedField === 'merchant-acct' ? (
                            <Check className="w-3.5 h-3.5 text-emerald-600" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-slate-500 dark:text-slate-400">Bank / Wallet</span>
                      <span className="text-slate-800 dark:text-slate-200 font-medium">
                        {receivingAccount.bank_name} ({receivingAccount.currency})
                      </span>
                    </div>
                    {receivingAccount.routing_or_tag && (
                      <div className="flex items-center justify-between gap-3">
                        <span className="text-slate-500 dark:text-slate-400">Routing / Tag</span>
                        <span className="font-mono tabular-nums text-slate-800 dark:text-slate-200">
                          {receivingAccount.routing_or_tag}
                        </span>
                      </div>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="onedosh-sender-name"
                      className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                    >
                      Your Sender Account Name
                    </label>
                    <input
                      id="onedosh-sender-name"
                      type="text"
                      required
                      value={senderName}
                      onChange={(e) => setSenderName(e.target.value)}
                      placeholder="Name on the account you transferred from"
                      className="w-full h-10 px-3 text-sm border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-600/20 focus:border-indigo-600"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="onedosh-transfer-ref"
                      className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                    >
                      One Dosh Transfer Reference / Receipt ID
                    </label>
                    <input
                      id="onedosh-transfer-ref"
                      type="text"
                      required
                      value={transferReference}
                      onChange={(e) => setTransferReference(e.target.value)}
                      placeholder="e.g. OD-TXN-894210"
                      className="w-full h-10 px-3 text-sm font-mono border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-600/20 focus:border-indigo-600"
                    />
                  </div>

                  {errorMessage && (
                    <div
                      role="alert"
                      className="p-3 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300"
                    >
                      {errorMessage}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={isProcessing}
                    className="w-full h-11 px-4 bg-indigo-600 hover:bg-indigo-700 dark:bg-indigo-500 dark:hover:bg-indigo-400 disabled:opacity-60 text-white text-sm font-medium rounded-lg transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
                  >
                    <Landmark className="w-4 h-4" />
                    {isProcessing
                      ? 'Confirming One Dosh Transfer...'
                      : `Confirm ${proPrice} One Dosh Transfer & Unlock Pro`}
                  </button>
                </>
              ) : (
                <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-2 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  <p className="font-semibold text-slate-900 dark:text-white">
                    No One Dosh receiving account has been linked yet
                  </p>
                  <p>
                    Use the <span className="font-medium">Bank Card</span> tab above to pay right
                    now, or link a One Dosh bank account under{' '}
                    <span className="font-medium">One Dosh Payouts</span> in the workspace sidebar.
                  </p>
                </div>
              )}
            </form>
          )}
        </section>
      </div>
    </div>
  );
};
