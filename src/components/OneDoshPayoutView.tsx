import React, { useEffect, useState } from 'react';
import { Building2, Check, Copy, Landmark, ShieldCheck } from 'lucide-react';
import { OneDoshPayoutAccount } from '../types/proposal';

interface OneDoshPayoutViewProps {
  payoutAccount: OneDoshPayoutAccount | null;
  onSavePayoutAccount: (input: {
    account_name: string;
    account_number: string;
    bank_name: string;
    currency: 'USD' | 'NGN';
    routing_or_tag: string;
    is_active: boolean;
  }) => Promise<{ account: OneDoshPayoutAccount; syncedMerchantCheckout: boolean }>;
}

export const OneDoshPayoutView: React.FC<OneDoshPayoutViewProps> = ({
  payoutAccount,
  onSavePayoutAccount,
}) => {
  const [accountName, setAccountName] = useState(payoutAccount?.account_name || '');
  const [accountNumber, setAccountNumber] = useState(payoutAccount?.account_number || '');
  const [bankName, setBankName] = useState(payoutAccount?.bank_name || 'One Dosh');
  const [currency, setCurrency] = useState<'USD' | 'NGN'>(payoutAccount?.currency || 'USD');
  const [routingOrTag, setRoutingOrTag] = useState(payoutAccount?.routing_or_tag || '');
  const [isActive, setIsActive] = useState(payoutAccount?.is_active ?? true);

  const [isSaving, setIsSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [copiedField, setCopiedField] = useState<string | null>(null);

  useEffect(() => {
    if (payoutAccount) {
      setAccountName(payoutAccount.account_name);
      setAccountNumber(payoutAccount.account_number);
      setBankName(payoutAccount.bank_name || 'One Dosh');
      setCurrency(payoutAccount.currency || 'USD');
      setRoutingOrTag(payoutAccount.routing_or_tag || '');
      setIsActive(payoutAccount.is_active);
    }
  }, [payoutAccount]);

  const handleCopy = async (value: string, label: string) => {
    await navigator.clipboard.writeText(value);
    setCopiedField(label);
    setTimeout(() => setCopiedField((prev) => (prev === label ? null : prev)), 1800);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSavedNotice(null);

    const cleanName = accountName.trim();
    const cleanNumber = accountNumber.replace(/\s+/g, '').trim();
    const cleanBank = bankName.trim() || 'One Dosh';

    if (cleanName.length < 2) {
      setErrorMessage('Enter the full Account Name on your One Dosh bank account.');
      return;
    }
    if (cleanNumber.length < 6 || cleanNumber.length > 34) {
      setErrorMessage('Enter a valid One Dosh bank account number (6–34 characters).');
      return;
    }

    setIsSaving(true);
    try {
      const result = await onSavePayoutAccount({
        account_name: cleanName,
        account_number: cleanNumber,
        bank_name: cleanBank,
        currency,
        routing_or_tag: routingOrTag.trim(),
        is_active: isActive,
      });
      setSavedNotice(
        result.syncedMerchantCheckout
          ? 'One Dosh receiving account linked and live on customer checkout.'
          : 'Your One Dosh receiving account has been saved to your workspace.'
      );
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to save your One Dosh account details.'
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="max-w-4xl grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 sm:p-8 space-y-6">
        <div className="pb-5 border-b border-slate-100 dark:border-slate-800 space-y-1">
          <div className="flex items-center gap-2 text-indigo-600 dark:text-indigo-400 text-xs font-semibold">
            <Landmark className="w-4 h-4" />
            <span>One Dosh Payout Integration</span>
          </div>
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
            Link Your One Dosh Account
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
            Enter your One Dosh bank account number and account name so customers can send payments
            directly to you on checkout and inside client scopes.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="onedosh-account-name"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
            >
              Account Name
            </label>
            <input
              id="onedosh-account-name"
              type="text"
              required
              value={accountName}
              onChange={(e) => {
                setAccountName(e.target.value);
                setSavedNotice(null);
              }}
              placeholder="e.g. Chukwuneke Francis"
              className="w-full h-10 px-3 text-sm border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-600/20 focus:border-indigo-600"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label
                htmlFor="onedosh-account-number"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                Bank Account Number
              </label>
              <input
                id="onedosh-account-number"
                type="text"
                required
                value={accountNumber}
                onChange={(e) => {
                  setAccountNumber(e.target.value);
                  setSavedNotice(null);
                }}
                placeholder="Enter your One Dosh account number"
                className="w-full h-10 px-3 text-sm font-mono tabular-nums border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-600/20 focus:border-indigo-600"
              />
            </div>

            <div>
              <label
                htmlFor="onedosh-currency"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                Wallet Currency
              </label>
              <select
                id="onedosh-currency"
                value={currency}
                onChange={(e) => {
                  setCurrency(e.target.value === 'NGN' ? 'NGN' : 'USD');
                  setSavedNotice(null);
                }}
                className="w-full h-10 px-3 text-sm border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-600/20 focus:border-indigo-600"
              >
                <option value="USD">USD ($)</option>
                <option value="NGN">NGN (₦)</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="onedosh-bank-name"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                Bank / Receiving Institution
              </label>
              <input
                id="onedosh-bank-name"
                type="text"
                required
                value={bankName}
                onChange={(e) => {
                  setBankName(e.target.value);
                  setSavedNotice(null);
                }}
                placeholder="e.g. One Dosh / Partner Bank"
                className="w-full h-10 px-3 text-sm border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-600/20 focus:border-indigo-600"
              />
            </div>

            <div>
              <label
                htmlFor="onedosh-routing"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                Routing Number / One Dosh Tag (Optional)
              </label>
              <input
                id="onedosh-routing"
                type="text"
                value={routingOrTag}
                onChange={(e) => {
                  setRoutingOrTag(e.target.value);
                  setSavedNotice(null);
                }}
                placeholder="e.g. ACH Routing or @tag"
                className="w-full h-10 px-3 text-sm font-mono tabular-nums border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-600/20 focus:border-indigo-600"
              />
            </div>
          </div>

          <label className="flex items-start gap-2.5 pt-1 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-600"
            />
            <span className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              Accept customer payments into this One Dosh bank account on checkout and display on
              client Scope of Work exports.
            </span>
          </label>

          {errorMessage && (
            <div
              role="alert"
              className="p-3 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300"
            >
              {errorMessage}
            </div>
          )}

          {savedNotice && (
            <div
              role="status"
              className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-800 dark:text-emerald-200 flex items-center gap-2"
            >
              <Check className="w-4 h-4 shrink-0" />
              <span>{savedNotice}</span>
            </div>
          )}

          <div className="pt-2 flex items-center justify-end">
            <button
              type="submit"
              disabled={isSaving}
              className="h-11 px-5 bg-indigo-600 hover:bg-indigo-700 dark:bg-indigo-500 dark:hover:bg-indigo-400 disabled:opacity-60 text-white text-sm font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              {isSaving ? 'Saving One Dosh Account...' : 'Link One Dosh Account'}
            </button>
          </div>
        </form>
      </div>

      <aside className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5">
        <div className="flex items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <Building2 className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Receiving Account Preview
            </h3>
          </div>
          <span
            className={`text-xs font-medium ${
              payoutAccount?.account_number
                ? 'text-emerald-600 dark:text-emerald-400'
                : 'text-slate-400'
            }`}
          >
            {payoutAccount?.account_number ? 'Linked' : 'Not linked'}
          </span>
        </div>

        {payoutAccount?.account_number ? (
          <div className="space-y-4">
            <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-3 text-xs">
              <div className="flex items-center justify-between gap-3">
                <span className="text-slate-500 dark:text-slate-400">Account Name</span>
                <span className="font-semibold text-slate-900 dark:text-white text-right">
                  {payoutAccount.account_name}
                </span>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-slate-500 dark:text-slate-400">Account Number</span>
                <div className="flex items-center gap-2">
                  <span className="font-mono font-semibold tabular-nums text-slate-900 dark:text-white">
                    {payoutAccount.account_number}
                  </span>
                  <button
                    type="button"
                    onClick={() => void handleCopy(payoutAccount.account_number, 'acct')}
                    className="p-1 text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 cursor-pointer"
                    aria-label="Copy One Dosh account number"
                  >
                    {copiedField === 'acct' ? (
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-slate-500 dark:text-slate-400">Bank / Provider</span>
                <span className="text-slate-800 dark:text-slate-200 font-medium">
                  {payoutAccount.bank_name} ({payoutAccount.currency})
                </span>
              </div>
              {payoutAccount.routing_or_tag && (
                <div className="flex items-center justify-between gap-3">
                  <span className="text-slate-500 dark:text-slate-400">Routing / Tag</span>
                  <span className="font-mono tabular-nums text-slate-800 dark:text-slate-200">
                    {payoutAccount.routing_or_tag}
                  </span>
                </div>
              )}
            </div>

            <div className="flex items-start gap-2.5 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              <ShieldCheck className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0 mt-0.5" />
              <p>
                Customers upgrading to Pro or reviewing your Scope of Work can pay using these exact
                One Dosh receiving details or by bank card.
              </p>
            </div>
          </div>
        ) : (
          <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
            No One Dosh bank account linked yet. Enter your Account Name and Bank Account Number on
            the left to start receiving money from customers.
          </p>
        )}
      </aside>
    </div>
  );
};
