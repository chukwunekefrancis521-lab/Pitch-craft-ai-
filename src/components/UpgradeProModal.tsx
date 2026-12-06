import React from 'react';
import { X } from 'lucide-react';
import { OneDoshPayoutAccount, PlanTier, UserAccount } from '../types/proposal';
import { PricingUpgradeView } from './PricingUpgradeView';

interface UpgradeProModalProps {
  isOpen: boolean;
  onClose: () => void;
  creditsRemaining: number;
  planTier: PlanTier;
  userEmail: string | null;
  userAccount?: UserAccount | null;
  receivingAccount?: OneDoshPayoutAccount | null;
  onUpgradeSuccess: (updatedFields: Partial<UserAccount>) => void;
}

export const UpgradeProModal: React.FC<UpgradeProModalProps> = ({
  isOpen,
  onClose,
  creditsRemaining,
  planTier,
  userEmail,
  userAccount,
  receivingAccount,
  onUpgradeSuccess,
}) => {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Pricing and Upgrade"
    >
      <div className="w-full max-w-4xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 sm:p-8 relative my-8">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close upgrade modal"
          className="absolute top-4 right-4 p-2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-lg cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        <PricingUpgradeView
          creditsRemaining={creditsRemaining}
          planTier={planTier}
          userEmail={userEmail}
          userAccount={userAccount}
          receivingAccount={receivingAccount}
          onUpgradeSuccess={onUpgradeSuccess}
          onStartFree={onClose}
          compact
        />
      </div>
    </div>
  );
};
