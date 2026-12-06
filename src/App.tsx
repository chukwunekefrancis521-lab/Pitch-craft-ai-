import { useEffect, useState } from 'react';
import { User, onAuthStateChanged, signOut } from 'firebase/auth';
import {
  Archive,
  Calculator,
  FilePlus2,
  Home,
  Landmark,
  LogOut,
  Menu,
  Moon,
  PenLine,
  ShieldCheck,
  Sparkles,
  Sun,
  UserCircle2,
  X,
} from 'lucide-react';
import { AuthMode, AuthPage } from './components/AuthPage';
import { BrandLogo } from './components/BrandLogo';
import { FreelancerProfileView } from './components/FreelancerProfileView';
import { LandingPage } from './components/LandingPage';
import { OneDoshPayoutView } from './components/OneDoshPayoutView';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallButton';
import { PricingUpgradeView } from './components/PricingUpgradeView';
import { ProposalStudio } from './components/ProposalStudio';
import { RateCalculatorView } from './components/RateCalculatorView';
import { SavedLibrary } from './components/SavedLibrary';
import { UpgradeProModal } from './components/UpgradeProModal';
import { DEFAULT_INPUT, DEFAULT_PROFILE } from './data/presets';
import { auth } from './lib/firebase';
import {
  decrementUserCredit,
  deleteProposalFromFirestore,
  ensureFreelancerProfile,
  ensureUserAccount,
  getMerchantReceivingAccount,
  getOneDoshPayoutAccount,
  listUserProposals,
  saveFreelancerProfileToFirestore,
  saveOneDoshPayoutAccount,
  saveProposalToFirestore,
  updateProposalStatusInFirestore,
} from './services/firestoreService';
import {
  FreelancerProfile,
  GeneratedProposalContent,
  OneDoshPayoutAccount,
  PricingModel,
  ProposalInput,
  ProposalStatus,
  SavedProposal,
  UserAccount,
} from './types/proposal';

type ActiveTab = 'studio' | 'library' | 'calculator' | 'profile' | 'payouts' | 'upgrade';
type AppSurface = 'landing' | 'auth' | 'workspace';

const THEME_STORAGE_KEY = 'pitchcraft_theme_v1';

const TAB_TITLES: Record<ActiveTab, string> = {
  studio: 'New Proposal',
  library: 'Saved Proposals',
  calculator: 'Rate & Scope Calculator',
  profile: 'My Freelancer Profile',
  payouts: 'One Dosh Payouts',
  upgrade: 'Pricing & Payment',
};

export default function App() {
  const [isDark, setIsDark] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(THEME_STORAGE_KEY);
      if (saved === 'dark') return true;
      if (saved === 'light') return false;
      return window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false;
    } catch {
      return false;
    }
  });

  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [userAccount, setUserAccount] = useState<UserAccount | null>(null);
  const [surface, setSurface] = useState<AppSurface>('landing');
  const [authMode, setAuthMode] = useState<AuthMode>('signup');
  const [loadingUserData, setLoadingUserData] = useState(false);

  const [activeTab, setActiveTab] = useState<ActiveTab>('studio');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [upgradeModalOpen, setUpgradeModalOpen] = useState(false);
  const [justExhaustedTrial, setJustExhaustedTrial] = useState(false);
  const [ownerPayoutSetupOpen, setOwnerPayoutSetupOpen] = useState(false);

  const [profile, setProfile] = useState<FreelancerProfile>(DEFAULT_PROFILE);
  const [savedProposals, setSavedProposals] = useState<SavedProposal[]>([]);
  const [oneDoshAccount, setOneDoshAccount] = useState<OneDoshPayoutAccount | null>(null);
  const [merchantReceivingAccount, setMerchantReceivingAccount] =
    useState<OneDoshPayoutAccount | null>(null);
  const [input, setInput] = useState<ProposalInput>(DEFAULT_INPUT);
  const [generated, setGenerated] = useState<GeneratedProposalContent | null>(null);
  const [activeSavedId, setActiveSavedId] = useState<string | null>(null);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, isDark ? 'dark' : 'light');
    } catch {
      // Ignore storage errors
    }
  }, [isDark]);

  const loadAuthenticatedWorkspace = async (user: User) => {
    setLoadingUserData(true);
    setSurface('workspace');
    try {
      const [account, loadedProfile, loadedProposals, loadedOneDosh, loadedMerchant] =
        await Promise.all([
          ensureUserAccount(user),
          ensureFreelancerProfile(user),
          listUserProposals(user.uid),
          getOneDoshPayoutAccount(user.uid).catch(() => null),
          getMerchantReceivingAccount().catch(() => null),
        ]);
      setUserAccount(account);
      setProfile(loadedProfile);
      setSavedProposals(loadedProposals);
      setOneDoshAccount(loadedOneDosh);
      setMerchantReceivingAccount(loadedMerchant || loadedOneDosh);
      setInput((prev) => ({
        ...prev,
        currency: loadedProfile.currency || 'USD',
      }));
      if (account.plan === 'free' && account.credits <= 0) {
        setActiveTab('upgrade');
      }
    } finally {
      setLoadingUserData(false);
    }
  };

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (!user) {
        setUserAccount(null);
        setProfile(DEFAULT_PROFILE);
        setSavedProposals([]);
        setOneDoshAccount(null);
        setMerchantReceivingAccount(null);
        setJustExhaustedTrial(false);
        setSurface((prev) => (prev === 'workspace' ? 'landing' : prev));
        setAuthReady(true);
        return;
      }

      if (!user.emailVerified) {
        setSurface('auth');
        setAuthReady(true);
        return;
      }

      await loadAuthenticatedWorkspace(user);
      setAuthReady(true);
    });

    return unsubscribe;
  }, []);

  const handleCheckVerification = async (): Promise<boolean> => {
    const current = auth.currentUser;
    if (!current) return false;
    await current.reload();
    const refreshed = auth.currentUser;
    if (refreshed && refreshed.emailVerified) {
      setFirebaseUser(refreshed);
      await loadAuthenticatedWorkspace(refreshed);
      return true;
    }
    return false;
  };

  const handleToggleTheme = () => setIsDark((prev) => !prev);

  const handleOpenAuth = (mode: 'login' | 'signup' = 'signup') => {
    setAuthMode(mode);
    setSurface('auth');
  };

  const handleSignOut = async () => {
    await signOut(auth);
    setGenerated(null);
    setActiveSavedId(null);
    setJustExhaustedTrial(false);
    setSurface('landing');
    setMobileMenuOpen(false);
  };

  const handleSaveProfile = async (updated: FreelancerProfile) => {
    if (!firebaseUser) return;
    const saved = await saveFreelancerProfileToFirestore(firebaseUser.uid, updated);
    setProfile(saved);
    setInput((prev) => ({ ...prev, currency: saved.currency }));
  };

  const handleSaveOneDoshAccount = async (payload: {
    account_name: string;
    account_number: string;
    bank_name: string;
    currency: 'USD' | 'NGN';
    routing_or_tag: string;
    is_active: boolean;
  }) => {
    if (!firebaseUser) {
      throw new Error('Please sign in again before saving your payout account.');
    }
    const result = await saveOneDoshPayoutAccount(
      firebaseUser.uid,
      firebaseUser.email,
      payload
    );
    setOneDoshAccount(result.account);
    if (result.syncedMerchantCheckout) {
      setMerchantReceivingAccount(result.account);
    }
    return result;
  };

  const handleUpgradeSuccess = (updatedFields: Partial<UserAccount>) => {
    setUserAccount((prev) =>
      prev ? { ...prev, ...updatedFields, plan: 'pro' } : prev
    );
    setJustExhaustedTrial(false);
    setUpgradeModalOpen(false);
    setActiveTab('studio');
  };

  const handleAfterGenerate = async (
    content: GeneratedProposalContent,
    currentInput: ProposalInput
  ) => {
    if (!firebaseUser) return;

    const currentPlan = userAccount?.plan ?? 'free';
    const nextCredits =
      currentPlan === 'free'
        ? Math.max(0, (userAccount?.credits ?? 0) - 1)
        : (userAccount?.credits ?? 0);

    if (currentPlan === 'free') {
      await decrementUserCredit(firebaseUser.uid);
      setUserAccount((prev) =>
        prev ? { ...prev, credits: Math.max(0, prev.credits - 1) } : prev
      );
    }

    const saved = await saveProposalToFirestore({
      uid: firebaseUser.uid,
      proposalId: null,
      status: 'Draft',
      input: currentInput,
      content,
      profile,
    });
    setSavedProposals((prev) => [saved, ...prev]);
    setActiveSavedId(saved.id);

    if (currentPlan === 'free' && nextCredits <= 0) {
      setJustExhaustedTrial(true);
      setActiveTab('upgrade');
      setUpgradeModalOpen(false);
    }
  };

  const handleSaveProposal = async (content: GeneratedProposalContent) => {
    if (!firebaseUser) return;
    const existing = savedProposals.find((p) => p.id === activeSavedId);
    const saved = await saveProposalToFirestore({
      uid: firebaseUser.uid,
      proposalId: activeSavedId,
      status: existing?.status || 'Draft',
      input,
      content,
      profile,
    });

    setSavedProposals((prev) => {
      const exists = prev.some((p) => p.id === saved.id);
      if (exists) {
        return prev.map((p) => (p.id === saved.id ? saved : p));
      }
      return [saved, ...prev];
    });
    setActiveSavedId(saved.id);
  };

  const handleOpenProposal = (item: SavedProposal) => {
    setInput(item.input);
    setGenerated(item.content);
    setActiveSavedId(item.id);
    setActiveTab('studio');
    setMobileMenuOpen(false);
  };

  const handleUpdateStatus = async (id: string, status: ProposalStatus) => {
    await updateProposalStatusInFirestore(id, status);
    setSavedProposals((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, status, updatedAt: new Date().toISOString() } : item
      )
    );
  };

  const handleDuplicateProposal = async (item: SavedProposal) => {
    if (!firebaseUser) return;
    const duplicatedContent: GeneratedProposalContent = {
      ...item.content,
      title: `${item.content.title} (Copy)`,
    };
    const duplicatedInput: ProposalInput = {
      ...item.input,
      projectTitle: `${item.input.projectTitle || item.content.title} (Copy)`,
    };
    const saved = await saveProposalToFirestore({
      uid: firebaseUser.uid,
      proposalId: null,
      status: 'Draft',
      input: duplicatedInput,
      content: duplicatedContent,
      profile,
    });
    setSavedProposals((prev) => [saved, ...prev]);
  };

  const handleDeleteProposal = async (id: string) => {
    await deleteProposalFromFirestore(id);
    setSavedProposals((prev) => prev.filter((item) => item.id !== id));
    if (activeSavedId === id) {
      setActiveSavedId(null);
    }
  };

  const handleApplyQuoteToStudio = (quote: {
    targetBudget: string;
    timeline: string;
    pricingModel: PricingModel;
    scopeNotes: string;
  }) => {
    setInput((prev) => ({
      ...prev,
      targetBudget: quote.targetBudget,
      timeline: quote.timeline,
      pricingModel: quote.pricingModel,
      customAngle: quote.scopeNotes,
    }));
    setActiveTab('studio');
  };

  const handleNewDraft = () => {
    setInput({ ...DEFAULT_INPUT, currency: profile.currency || 'USD' });
    setGenerated(null);
    setActiveSavedId(null);
    setActiveTab('studio');
    setMobileMenuOpen(false);
  };

  if (!authReady || loadingUserData) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex items-center justify-center p-6">
        <div className="text-center space-y-2">
          <p className="font-display text-lg font-semibold">PitchCraft AI</p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Loading your workspace...
          </p>
        </div>
      </div>
    );
  }

  const needsVerification = Boolean(firebaseUser && !firebaseUser.emailVerified);

  if (surface === 'auth' || needsVerification) {
    return (
      <AuthPage
        key={authMode}
        initialMode={authMode}
        isDark={isDark}
        onToggleTheme={handleToggleTheme}
        onBackToLanding={() => setSurface('landing')}
        needsEmailVerification={needsVerification}
        pendingUserEmail={firebaseUser?.email ?? null}
        onCheckVerification={handleCheckVerification}
      />
    );
  }

  if (surface === 'landing' || !firebaseUser) {
    return (
      <LandingPage
        isDark={isDark}
        onToggleTheme={handleToggleTheme}
        onOpenAuth={handleOpenAuth}
        isAuthenticated={Boolean(firebaseUser)}
        onEnterWorkspace={() => {
          setSurface('workspace');
          if (userAccount && userAccount.plan === 'free' && userAccount.credits <= 0) {
            setActiveTab('upgrade');
          }
        }}
      />
    );
  }

  const creditsRemaining = userAccount?.credits ?? 0;
  const planTier = userAccount?.plan ?? 'free';
  const isPaywalled = Boolean(userAccount && planTier === 'free' && creditsRemaining <= 0);
  const activeReceivingAccount = merchantReceivingAccount || oneDoshAccount;

  const isOwnerUser = firebaseUser.email?.toLowerCase() === 'chukwunekefrancis521@gmail.com';

  // Hard Paywall Screen after 3 free trials: user cannot access the app again unless they pay
  if (isPaywalled) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col">
        <header className="h-16 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-6">
          <div className="flex items-center gap-3">
            <BrandLogo size="sm" />
            <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">
              /
            </span>
            <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
              {ownerPayoutSetupOpen && isOwnerUser ? 'One Dosh Payout Setup' : 'Pro Payment Required'}
            </span>
          </div>

          <div className="flex items-center gap-4 text-xs">
            <span className="hidden sm:inline text-slate-500 dark:text-slate-400">
              {firebaseUser.email}
            </span>
            {isOwnerUser && (
              <button
                type="button"
                onClick={() => setOwnerPayoutSetupOpen((prev) => !prev)}
                className="inline-flex items-center gap-1.5 text-indigo-600 dark:text-indigo-400 font-medium hover:underline cursor-pointer"
              >
                <Landmark className="w-3.5 h-3.5" />
                <span>{ownerPayoutSetupOpen ? 'Back to Payment' : 'One Dosh Payouts'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleToggleTheme}
              className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white cursor-pointer"
            >
              {isDark ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
              <span>{isDark ? 'Light' : 'Dark'}</span>
            </button>
            <button
              type="button"
              onClick={() => setSurface('landing')}
              className="inline-flex items-center gap-1 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white cursor-pointer"
            >
              <Home className="w-3.5 h-3.5" />
              <span>Home</span>
            </button>
            <button
              type="button"
              onClick={() => void handleSignOut()}
              className="inline-flex items-center gap-1 text-red-600 dark:text-red-400 hover:underline cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign out</span>
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-10 max-w-5xl w-full mx-auto">
          {ownerPayoutSetupOpen && isOwnerUser ? (
            <OneDoshPayoutView
              payoutAccount={oneDoshAccount}
              onSavePayoutAccount={handleSaveOneDoshAccount}
            />
          ) : (
            <PricingUpgradeView
              creditsRemaining={creditsRemaining}
              planTier={planTier}
              userEmail={firebaseUser.email}
              userAccount={userAccount}
              receivingAccount={activeReceivingAccount}
              justExhaustedTrial={justExhaustedTrial}
              onUpgradeSuccess={handleUpgradeSuccess}
            />
          )}
        </main>
      </div>
    );
  }

  const navItems: { id: ActiveTab; label: string; icon: typeof PenLine; count?: number }[] = [
    { id: 'studio', label: 'New Proposal', icon: PenLine },
    { id: 'library', label: 'Saved Proposals', icon: Archive, count: savedProposals.length },
    { id: 'calculator', label: 'Rate Calculator', icon: Calculator },
    { id: 'profile', label: 'My Freelancer Profile', icon: UserCircle2 },
    { id: 'payouts', label: 'One Dosh Payouts', icon: Landmark },
  ];

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 no-print">
        <div className="h-16 px-6 flex items-center justify-between border-b border-slate-200 dark:border-slate-800">
          <BrandLogo size="sm" />
        </div>

        <div className="px-6 py-3.5 border-b border-slate-200 dark:border-slate-800 space-y-1">
          {planTier === 'pro' ? (
            <>
              <div className="flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-1 font-medium text-emerald-700 dark:text-emerald-400">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  Pro Plan
                </span>
                <span className="font-mono font-semibold text-indigo-600 dark:text-indigo-400">
                  Unlimited
                </span>
              </div>
              <p className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400 truncate">
                {userAccount?.card_brand
                  ? `${userAccount.card_brand} ·••• ${userAccount.card_last4 || '••••'}`
                  : 'All tools unlocked'}
              </p>
            </>
          ) : (
            <>
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-500 dark:text-slate-400">Free Credits</span>
                <span className="font-mono font-semibold tabular-nums text-indigo-600 dark:text-indigo-400">
                  {creditsRemaining} / 3 left
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 capitalize">
                {planTier} trial
              </p>
            </>
          )}
        </div>

        <nav className="flex-1 p-4 space-y-1" aria-label="Workspace Navigation">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-indigo-600 dark:bg-indigo-500 text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <span className="flex items-center gap-2.5 truncate">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </span>
                {typeof item.count === 'number' && item.count > 0 && (
                  <span
                    className={`font-mono text-xs tabular-nums ${
                      active ? 'text-indigo-100' : 'text-slate-400'
                    }`}
                  >
                    {item.count}
                  </span>
                )}
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => setActiveTab('upgrade')}
            className={`w-full flex items-center gap-2.5 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === 'upgrade'
                ? 'bg-indigo-600 dark:bg-indigo-500 text-white'
                : 'text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/50'
            }`}
          >
            <Sparkles className="w-4 h-4 shrink-0" />
            <span>{planTier === 'pro' ? 'Pro Billing & Receipt' : 'Upgrade to Pro'}</span>
          </button>
        </nav>

        <div className="p-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
          <PWAInstallButton compact />
          <div className="text-xs space-y-0.5">
            <p className="font-medium text-slate-900 dark:text-white truncate">
              {profile.full_name}
            </p>
            <p className="text-slate-500 dark:text-slate-400 truncate">
              {firebaseUser.email}
            </p>
          </div>

          <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={handleToggleTheme}
              title={isDark ? 'Light Theme' : 'Dark Theme'}
              className="inline-flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white cursor-pointer"
            >
              {isDark ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
              <span>{isDark ? 'Light' : 'Dark'}</span>
            </button>
            <button
              type="button"
              onClick={() => setSurface('landing')}
              className="inline-flex items-center gap-1 text-xs text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white cursor-pointer"
            >
              <Home className="w-3.5 h-3.5" />
              <span>Home</span>
            </button>
            <button
              type="button"
              onClick={() => void handleSignOut()}
              className="inline-flex items-center gap-1 text-xs text-slate-600 dark:text-slate-300 hover:text-red-600 dark:hover:text-red-400 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign out</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-40 lg:hidden no-print">
          <div
            className="fixed inset-0 bg-slate-950/50"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="fixed inset-y-0 left-0 w-64 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 flex flex-col z-50">
            <div className="h-16 px-5 flex items-center justify-between border-b border-slate-200 dark:border-slate-800">
              <BrandLogo size="sm" />
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close navigation"
                className="p-1.5 text-slate-500 hover:text-slate-900 dark:hover:text-white rounded-md cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="px-5 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs">
              <span className="text-slate-500 dark:text-slate-400 capitalize">
                {planTier} plan
              </span>
              <span className="font-mono font-semibold tabular-nums text-indigo-600 dark:text-indigo-400">
                {planTier === 'pro' ? 'Unlimited' : `${creditsRemaining} / 3 credits`}
              </span>
            </div>
            <nav className="flex-1 p-4 space-y-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                      active
                        ? 'bg-indigo-600 dark:bg-indigo-500 text-white'
                        : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon className="w-4 h-4 shrink-0" />
                      <span>{item.label}</span>
                    </span>
                    {typeof item.count === 'number' && item.count > 0 && (
                      <span className="font-mono text-xs tabular-nums">{item.count}</span>
                    )}
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() => {
                  setActiveTab('upgrade');
                  setMobileMenuOpen(false);
                }}
                className={`w-full flex items-center gap-2.5 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                  activeTab === 'upgrade'
                    ? 'bg-indigo-600 dark:bg-indigo-500 text-white'
                    : 'text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/50'
                }`}
              >
                <Sparkles className="w-4 h-4 shrink-0" />
                <span>{planTier === 'pro' ? 'Pro Billing & Receipt' : 'Upgrade to Pro'}</span>
              </button>
            </nav>
            <div className="p-4 border-t border-slate-200 dark:border-slate-800 space-y-3 text-xs">
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={handleToggleTheme}
                  className="text-slate-600 dark:text-slate-300 cursor-pointer"
                >
                  {isDark ? 'Light Mode' : 'Dark Mode'}
                </button>
                <button
                  type="button"
                  onClick={() => void handleSignOut()}
                  className="text-red-600 dark:text-red-400 cursor-pointer"
                >
                  Sign out
                </button>
              </div>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-8 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation"
              className="lg:hidden p-2 -ml-2 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white rounded-lg cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0 whitespace-nowrap">
              <span className="lg:hidden">
                <BrandLogo
                  size="sm"
                  wordmarkClassName="font-display font-semibold text-slate-900 dark:text-white"
                />
              </span>
              <span className="text-slate-300 dark:text-slate-700 lg:hidden" aria-hidden="true">
                /
              </span>
              <h1 className="font-display text-base font-semibold text-slate-900 dark:text-white truncate">
                {TAB_TITLES[activeTab]}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <div className="lg:hidden">
              <PWAInstallButton />
            </div>
            <button
              type="button"
              onClick={handleNewDraft}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-indigo-600 hover:bg-indigo-700 dark:bg-indigo-500 dark:hover:bg-indigo-400 text-white rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <FilePlus2 className="w-3.5 h-3.5" />
              New Draft
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1360px] w-full mx-auto">
          {activeTab === 'studio' && (
            <ProposalStudio
              input={input}
              setInput={setInput}
              profile={profile}
              oneDoshAccount={oneDoshAccount}
              generated={generated}
              setGenerated={setGenerated}
              activeSavedId={activeSavedId}
              creditsRemaining={creditsRemaining}
              planTier={planTier}
              onAfterGenerate={handleAfterGenerate}
              onSaveProposal={handleSaveProposal}
              onOpenProfile={() => setActiveTab('profile')}
              onOpenUpgradeModal={() => setUpgradeModalOpen(true)}
            />
          )}

          {activeTab === 'library' && (
            <SavedLibrary
              proposals={savedProposals}
              defaultCurrency={profile.currency || 'USD'}
              onOpenProposal={handleOpenProposal}
              onUpdateStatus={handleUpdateStatus}
              onDuplicateProposal={handleDuplicateProposal}
              onDeleteProposal={handleDeleteProposal}
              onCreateNew={handleNewDraft}
            />
          )}

          {activeTab === 'calculator' && (
            <RateCalculatorView
              defaultHourlyRate={profile.hourly_rate_numeric}
              defaultCurrency={profile.currency || 'USD'}
              onApplyQuoteToStudio={handleApplyQuoteToStudio}
            />
          )}

          {activeTab === 'profile' && (
            <FreelancerProfileView profile={profile} onSaveProfile={handleSaveProfile} />
          )}

          {activeTab === 'payouts' && (
            <OneDoshPayoutView
              payoutAccount={oneDoshAccount}
              onSavePayoutAccount={handleSaveOneDoshAccount}
            />
          )}

          {activeTab === 'upgrade' && (
            <PricingUpgradeView
              creditsRemaining={creditsRemaining}
              planTier={planTier}
              userEmail={firebaseUser.email}
              userAccount={userAccount}
              receivingAccount={activeReceivingAccount}
              justExhaustedTrial={justExhaustedTrial}
              onUpgradeSuccess={handleUpgradeSuccess}
              onStartFree={() => setActiveTab('studio')}
            />
          )}
        </main>
      </div>

      <UpgradeProModal
        isOpen={upgradeModalOpen}
        onClose={() => setUpgradeModalOpen(false)}
        creditsRemaining={creditsRemaining}
        planTier={planTier}
        userEmail={firebaseUser.email}
        userAccount={userAccount}
        receivingAccount={activeReceivingAccount}
        onUpgradeSuccess={handleUpgradeSuccess}
      />

      <OfflineIndicator />
    </div>
  );
}
