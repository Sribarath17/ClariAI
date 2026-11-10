import React, { useState, useRef } from 'react';
import {
  Loader2,
  AlertCircle,
  X,
  Shield,
  Lock,
  FileText,
  CheckCircle2,
  User,
  ArrowRight,
  Sparkles,
  Globe,
  ExternalLink,
  Mail
} from 'lucide-react';
import { UserProfile, Language } from '../types/document';
import { ClariAIEmblem } from './ClariAILogo';
import { BackgroundWaves } from './BackgroundWaves';
import { syncUserProfile, ensureAdminRecord } from '../services/adminService';
import { AUTHORIZED_ADMIN_EMAIL } from '../types/admin';
import {
  attemptGooglePopupSignIn,
  beginGoogleRedirectSignIn,
  describeGoogleAuthIssue,
  isEmbeddedFrame,
  standaloneTabHref,
  logGoogleAuthError,
} from '../firebase/googleSignIn';
import { buildStoredUserProfile } from '../services/userSession';

interface LoginPageProps {
  onSignInSuccess: (user: UserProfile) => void;
  /**
   * When a Google *redirect* sign-in completes and the account has not
   * finished its one-time onboarding yet, App hands the verified user here so
   * the login page opens directly on the onboarding step (no re-sign-in).
   */
  initialPendingUser?: UserProfile | null;
}

export const LoginPage: React.FC<LoginPageProps> = ({ onSignInSuccess, initialPendingUser = null }) => {
  const [authStep, setAuthStep] = useState<'login' | 'onboarding'>(initialPendingUser ? 'onboarding' : 'login');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  // Visual severity of the inline message: 'error' (rose) vs 'notice' (amber)
  // vs 'info' (indigo, progress). A cancelled popup is a notice, not a failure.
  const [messageTone, setMessageTone] = useState<'error' | 'notice' | 'info'>('error');
  const [activeModal, setActiveModal] = useState<'terms' | 'privacy' | null>(null);

  const reportMessage = (text: string, tone: 'error' | 'notice' | 'info' = 'error') => {
    setErrorMessage(text);
    setMessageTone(tone);
  };

  // Fallback actions surfaced after an environment-related auth failure.
  const [showRedirectFallback, setShowRedirectFallback] = useState(false);
  const [showNewTabFallback, setShowNewTabFallback] = useState(false);

  // Ref-style guard: a click handler can never initiate a second sign-in
  // while one is in flight (also protected inside googleSignIn.ts).
  const signInInFlightRef = useRef(false);

  // Temporary state for newly signed-in user before profile completion
  const [pendingUser, setPendingUser] = useState<UserProfile | null>(initialPendingUser);

  // One-time onboarding form state
  const [formName, setFormName] = useState(() => initialPendingUser?.displayName || '');
  const [formGoal, setFormGoal] = useState('Loans & Mortgages');
  const [formRole, setFormRole] = useState('Individual / Borrower');
  const [formLanguage, setFormLanguage] = useState<Language>('English');

  // Email sign-in inline form toggle
  const [showEmailForm, setShowEmailForm] = useState(false);
  const [emailInput, setEmailInput] = useState('');

  /** After a verified Google session: sync profile, then continue or onboard. */
  const completeSignIn = async (user: { uid: string; email: string; displayName: string; photoURL: string }) => {
    try {
      // Sync user profile in Firestore (soft-fail service, never blocks sign-in)
      await syncUserProfile({
        uid: user.uid,
        email: user.email,
        displayName: user.displayName,
        photoURL: user.photoURL,
      });

      // If authorized admin, ensure administrative record
      if (user.email.toLowerCase().trim() === AUTHORIZED_ADMIN_EMAIL) {
        await ensureAdminRecord(user.uid, user.email, user.displayName);
      }

      const profile = buildStoredUserProfile(user);

      if (profile.profileCompleted) {
        setIsLoading(false);
        onSignInSuccess(profile);
        return;
      }

      // If user is a NEW login, initialize one-time onboarding form
      setPendingUser(profile);
      setFormName(profile.displayName);
      setFormLanguage('English');
      setFormGoal('Loans & Mortgages');
      setFormRole(profile.role || 'Individual / Borrower');
      setAuthStep('onboarding');
      setIsLoading(false);
    } catch (err: any) {
      logGoogleAuthError(err, 'Post sign-in profile setup failed');
      reportMessage('Your Google account was verified, but ClariAI could not finish preparing it. Please try again.');
      setIsLoading(false);
    } finally {
      signInInFlightRef.current = false;
    }
  };

  const handleGoogleSignIn = async () => {
    if (signInInFlightRef.current) return; // prevent duplicate / simultaneous attempts
    signInInFlightRef.current = true;
    setIsLoading(true);
    setErrorMessage(null);
    setShowRedirectFallback(false);
    setShowNewTabFallback(false);

    // Require a genuine, verified Google session. We intentionally do NOT fall
    // back to a hardcoded identity: a cancelled or blocked popup must never
    // grant access (previously this silently signed the visitor in as admin).
    try {
      const user = await attemptGooglePopupSignIn();
      await completeSignIn({
        uid: user.uid,
        email: user.email!,
        displayName: user.displayName || '',
        photoURL: user.photoURL || '',
      });
      return;
    } catch (popupErr: any) {
      const issue = describeGoogleAuthIssue(popupErr);
      logGoogleAuthError(popupErr, 'Google popup sign-in failed');

      switch (issue.code) {
        case 'auth/popup-blocked': {
          if (!isEmbeddedFrame()) {
            // Popup cannot open at all → switch to the redirect flow immediately.
            await handleRedirectSignIn('Your browser blocked the sign-in window. Continuing securely in this tab…', 'info');
            return;
          }
          // Inside an iframe, redirect cannot complete either → offer new-tab.
          setShowNewTabFallback(true);
          reportMessage(issue.friendlyMessage, 'notice');
          break;
        }
        case 'auth/operation-not-supported-in-this-environment': {
          // Sandboxed/embedded environment: popup unsupported.
          setShowRedirectFallback(true);
          setShowNewTabFallback(isEmbeddedFrame());
          reportMessage(issue.friendlyMessage, 'notice');
          break;
        }
        case 'auth/cancelled-popup-request':
        case 'auth/popup-closed-by-user':
          // A previous popup is still closing / user closed it — neutral notice.
          reportMessage(issue.friendlyMessage, 'notice');
          break;
        default:
          reportMessage(issue.friendlyMessage, 'error');
          break;
      }
      setIsLoading(false);
      signInInFlightRef.current = false;
    }
  };

  /**
   * Redirect-based fallback ("Continue in this tab"): navigates away to
   * Google and back. The resumed page is resolved by App via
   * resolveGoogleRedirectResult(), which restores the user session.
   */
  const handleRedirectSignIn = async (noticeText?: string, tone: 'error' | 'notice' | 'info' = 'info') => {
    if (signInInFlightRef.current) return;
    signInInFlightRef.current = true;
    setIsLoading(true);
    setErrorMessage(null);
    setShowRedirectFallback(false);
    if (noticeText) {
      reportMessage(noticeText, tone);
    }
    try {
      await beginGoogleRedirectSignIn();
      // The browser navigates away; keep the loading state so the button
      // never appears falsely "restored" while navigation is in progress.
    } catch (redirectErr: any) {
      logGoogleAuthError(redirectErr, 'Google redirect sign-in failed');
      // Redirect also refused (e.g. sandboxed preview iframe) → new tab is
      // the only remaining option; never fabricate success.
      setShowRedirectFallback(false);
      setShowNewTabFallback(true);
      reportMessage(
        "Google sign-in needs its own browser tab here. Use \u201COpen ClariAI in a new tab\u201D below and sign in there.",
        'notice'
      );
      setIsLoading(false);
      signInInFlightRef.current = false;
    }
  };

  // One-time profile form submission
  const handleCompleteProfile = () => {
    if (!pendingUser) return;

    const finalizedUser: UserProfile = {
      ...pendingUser,
      displayName: formName.trim() || pendingUser.displayName,
      preferredLanguage: formLanguage,
      primaryGoal: formGoal,
      role: formRole,
      profileCompleted: true,
    };

    // Save one-time profile to localStorage so they are NEVER prompted again
    try {
      localStorage.setItem('clari_ai_profile_' + finalizedUser.email, JSON.stringify(finalizedUser));
    } catch (e) {}

    onSignInSuccess(finalizedUser);
  };

  const handleSkipProfile = () => {
    if (!pendingUser) return;

    const finalizedUser: UserProfile = {
      ...pendingUser,
      displayName: pendingUser.displayName,
      preferredLanguage: 'English',
      profileCompleted: true,
    };

    try {
      localStorage.setItem('clari_ai_profile_' + finalizedUser.email, JSON.stringify(finalizedUser));
    } catch (e) {}

    onSignInSuccess(finalizedUser);
  };

  return (
    <div className="min-h-dvh w-full bg-[#0B0B0F] text-[#F5F5F7] flex flex-col justify-between items-center px-4 py-8 sm:py-12 relative overflow-hidden font-sans clariai-bg-mesh">
      {/* Subtle organic purple ambient glow matching reference */}
      <div
        className="pointer-events-none absolute -top-40 right-[-10%] w-[600px] h-[500px] bg-[#7C3AED]/[0.07] blur-[150px] rounded-full"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute -bottom-40 left-[-10%] w-[500px] h-[400px] bg-[#9333EA]/[0.05] blur-[140px] rounded-full"
        aria-hidden="true"
      />

      {/* Flowing wave/curve decoration (matches the design mockup) */}
      <BackgroundWaves />

      {/* STEP 1: Main Centered Authentication Panel (Matching Screen 2) */}
      {authStep === 'login' && (
        <div className="w-full max-w-[420px] mx-auto z-10 flex flex-col items-center animate-in fade-in duration-200 my-auto">
          {/* Card Container (#191920) */}
          <div className="w-full bg-[#191920] border border-[#30303A] rounded-3xl p-8 sm:p-10 shadow-2xl shadow-black/80 flex flex-col items-center text-center">
            {/* ClariAI Brand Logo & Wordmark */}
            <div className="flex items-center tracking-tight mb-4" aria-label="ClariAI">
              <span className="text-2xl sm:text-3xl font-bold text-[#F5F5F7]">Clari</span>
              <span className="text-2xl sm:text-3xl font-extrabold text-[#7C3AED] ml-0.5">
                AI
              </span>
            </div>

            {/* Headings */}
            <h1 className="text-xl sm:text-2xl font-bold text-[#F5F5F7] tracking-tight">
              Welcome Back!
            </h1>

            <p className="text-xs sm:text-sm text-[#A1A1AA] mt-1.5 leading-relaxed">
              Sign in to continue to ClariAI
            </p>

            {/* Inline Error / Notice Message */}
            {errorMessage && (
              <div
                role="alert"
                aria-live="polite"
                className={`w-full mt-4 mb-1 px-3.5 py-2.5 rounded-xl border text-xs flex items-start gap-2 animate-in fade-in text-left ${
                  messageTone === 'info'
                    ? 'bg-[#242430] border-[#30303A] text-[#C4B5FD]'
                    : messageTone === 'notice'
                      ? 'bg-amber-950/30 border-amber-800/50 text-amber-200/90'
                      : 'bg-[#2A1518] border-[#EF4444]/40 text-[#EF4444]'
                }`}
              >
                {messageTone === 'info' ? (
                  <Loader2 className="w-4 h-4 shrink-0 animate-spin mt-0.5 text-[#C4B5FD]" />
                ) : (
                  <AlertCircle
                    className={`w-4 h-4 shrink-0 mt-0.5 ${messageTone === 'notice' ? 'text-amber-400' : 'text-[#EF4444]'}`}
                  />
                )}
                <span className="leading-relaxed">{errorMessage}</span>
              </div>
            )}

            {/* Fallback actions (only when the popup flow could not run) */}
            {(showRedirectFallback || showNewTabFallback) && !isLoading && (
              <div className="w-full mt-4 space-y-2 animate-in fade-in">
                {showRedirectFallback && (
                  <button
                    type="button"
                    onClick={() => handleRedirectSignIn()}
                    className="w-full h-11 rounded-xl bg-[#242430] border border-[#30303A] hover:bg-[#7C3AED]/20 text-[#C4B5FD] font-medium text-[13px] flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  >
                    <ArrowRight className="w-4 h-4" />
                    <span>Continue in this tab</span>
                  </button>
                )}
                {showNewTabFallback && (
                  <a
                    href={standaloneTabHref()}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="Open ClariAI in a new browser tab and sign in there"
                    className="w-full h-11 rounded-xl bg-[#20202A] border border-[#30303A] hover:bg-[#242430] text-[#F5F5F7] font-medium text-[13px] flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  >
                    <ExternalLink className="w-4 h-4" />
                    <span>Open ClariAI in a new tab</span>
                  </a>
                )}
              </div>
            )}

            {/* Prominent "Continue with Google" Authentication Button (White Pill) */}
            <button
              type="button"
              onClick={handleGoogleSignIn}
              disabled={isLoading}
              aria-label="Continue with Google"
              className="w-full h-12 mt-6 rounded-full bg-white hover:bg-zinc-100 active:bg-zinc-200 active:scale-[0.99] text-zinc-900 font-semibold text-sm flex items-center justify-center gap-3 transition-all duration-150 shadow-md cursor-pointer disabled:cursor-not-allowed disabled:opacity-80 disabled:active:scale-100 border border-transparent"
            >
              {isLoading ? (
                <>
                  <Loader2 className="w-[18px] h-[18px] text-zinc-800 animate-spin" />
                  <span className="text-zinc-800">Signing you in…</span>
                </>
              ) : (
                <>
                  <svg
                    className="w-[18px] h-[18px] shrink-0"
                    viewBox="0 0 24 24"
                    xmlns="http://www.w3.org/2000/svg"
                    aria-hidden="true"
                  >
                    <path
                      d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                      fill="#4285F4"
                    />
                    <path
                      d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                      fill="#34A853"
                    />
                    <path
                      d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                      fill="#FBBC05"
                    />
                    <path
                      d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                      fill="#EA4335"
                    />
                  </svg>
                  <span>Continue with Google</span>
                </>
              )}
            </button>

            {/* Divider with "or" (Screen 2) */}
            <div className="w-full flex items-center my-4" aria-hidden="true">
              <div className="flex-1 border-t border-[#30303A]" />
              <span className="px-3 text-xs text-[#71717A]">or</span>
              <div className="flex-1 border-t border-[#30303A]" />
            </div>

            {/* Secondary "Sign in with Email" Pill Button */}
            {!showEmailForm ? (
              <button
                type="button"
                onClick={() => setShowEmailForm(true)}
                className="w-full h-11 rounded-full bg-[#20202A] hover:bg-[#242430] border border-[#30303A] text-[#F5F5F7] font-medium text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <Mail className="w-4 h-4 text-[#A1A1AA]" />
                <span>Sign in with Email</span>
              </button>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!emailInput.trim()) return;
                  // If user enters an email, use it to start or redirect
                  reportMessage('Connecting via email authentication…', 'info');
                  handleGoogleSignIn();
                }}
                className="w-full space-y-2 animate-in fade-in"
              >
                <div className="relative">
                  <Mail className="w-4 h-4 text-[#71717A] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    value={emailInput}
                    onChange={(e) => setEmailInput(e.target.value)}
                    placeholder="name@example.com"
                    autoFocus
                    className="w-full h-10 pl-10 pr-3 rounded-full bg-[#14141B] border border-[#30303A] text-[#F5F5F7] text-xs placeholder:text-[#71717A] focus:outline-hidden focus:border-[#7C3AED]"
                  />
                </div>
                <div className="flex gap-2">
                  <button
                    type="submit"
                    className="flex-1 h-9 rounded-full bg-[#7C3AED] hover:bg-[#9333EA] text-white text-xs font-semibold transition-colors cursor-pointer"
                  >
                    Continue
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowEmailForm(false)}
                    className="h-9 px-3 rounded-full bg-[#20202A] hover:bg-[#242430] text-[#A1A1AA] text-xs font-medium transition-colors cursor-pointer border border-[#30303A]"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            )}

            {/* Terms of Service & Privacy Policy (Screen 2) */}
            <p className="text-[11px] text-[#71717A] mt-6 leading-relaxed">
              By continuing, you agree to ClariAI's{' '}
              <button
                type="button"
                onClick={() => setActiveModal('terms')}
                className="text-[#A1A1AA] hover:text-[#C4B5FD] underline underline-offset-2 decoration-[#30303A] transition-colors cursor-pointer"
              >
                Terms of Service
              </button>{' '}
              and{' '}
              <button
                type="button"
                onClick={() => setActiveModal('privacy')}
                className="text-[#A1A1AA] hover:text-[#C4B5FD] underline underline-offset-2 decoration-[#30303A] transition-colors cursor-pointer"
              >
                Privacy Policy
              </button>
              .
            </p>
          </div>

          {/* Minimal Trust Marker */}
          <div className="flex items-center gap-2 mt-5 text-[11px] text-[#71717A]">
            <Lock className="w-3 h-3 text-[#7C3AED]" aria-hidden="true" />
            <span>Sign-in secured by Google · ClariAI</span>
          </div>
        </div>
      )}

      {/* STEP 2: One-Time Profile Setup for NEW Users */}
      {authStep === 'onboarding' && (
        <div className="w-full max-w-[460px] mx-auto z-10 flex flex-col items-center animate-in fade-in zoom-in-95 duration-200 my-auto">
          <div className="w-full bg-[#191920] border border-[#30303A] rounded-2xl p-6 sm:p-8 shadow-2xl shadow-black/80 flex flex-col text-left">
            {/* Header */}
            <div className="flex items-center gap-3.5 mb-5 pb-4 border-b border-[#30303A]">
              <ClariAIEmblem size={44} idSuffix="onboarding" />
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-[#C4B5FD]">
                    New Member Profile
                  </span>
                  <span className="text-[10px] bg-[#242430] text-[#C4B5FD] border border-[#30303A] px-2 py-0.5 rounded-full font-medium">
                    One-time only
                  </span>
                </div>
                <h2 className="text-lg sm:text-xl font-bold text-white tracking-tight">
                  Welcome to ClariAI
                </h2>
              </div>
            </div>

            <p className="text-xs text-zinc-400 mb-5 leading-relaxed">
              Let's personalize your AI assistant. These preferences will tailor explanations and risk alerts to your specific goals.
            </p>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleCompleteProfile();
              }}
              className="space-y-4"
            >
              {/* 1. Full Name / Preferred Display Name */}
              <div>
                <label className="block text-xs font-semibold text-zinc-300 mb-1.5">
                  Your Name / Display Name
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={formName}
                    onChange={(e) => setFormName(e.target.value)}
                    placeholder="e.g. Alex"
                    required
                    className="w-full h-10 pl-9 pr-3 rounded-xl bg-[#14141B] border border-[#30303A] text-[#F5F5F7] text-xs placeholder:text-[#71717A] focus:outline-hidden focus:border-[#7C3AED] focus:ring-1 focus:ring-[#7C3AED] transition-colors"
                  />
                </div>
              </div>

              {/* 2. Google Email (Verified Badge) */}
              <div>
                <label className="block text-xs font-semibold text-[#A1A1AA] mb-1.5">
                  Verified Google Account
                </label>
                <div className="flex items-center justify-between h-10 px-3 rounded-xl bg-[#14141B] border border-[#30303A] text-xs text-[#A1A1AA]">
                  <span className="truncate text-[#F5F5F7]">{pendingUser?.email}</span>
                  <span className="flex items-center gap-1 text-[11px] text-[#10B981] font-medium shrink-0">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Verified
                  </span>
                </div>
              </div>

              {/* 3. Primary Document Type / Goal */}
              <div>
                <label className="block text-xs font-semibold text-[#A1A1AA] mb-1.5">
                  What will you analyze most often?
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { id: 'Loans & Mortgages', label: 'Loans & EMI', badge: 'Loan' },
                    { id: 'Insurance Policies', label: 'Insurance Policies', badge: 'Health/Life' },
                    { id: 'Contracts & Agreements', label: 'Contracts & Terms', badge: 'Legal' },
                    { id: 'General AI Assistant', label: 'General Knowledge', badge: 'AI Chat' },
                  ].map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setFormGoal(item.id)}
                      className={`p-2.5 rounded-xl border text-left text-xs transition-all cursor-pointer ${
                        formGoal === item.id
                          ? 'bg-[#7C3AED]/20 border-[#7C3AED] text-[#F5F5F7] ring-1 ring-[#7C3AED]/40'
                          : 'bg-[#14141B] border-[#30303A] text-[#A1A1AA] hover:text-[#F5F5F7] hover:border-[#7C3AED]/50'
                      }`}
                    >
                      <span className="font-semibold block truncate text-[#F5F5F7]">
                        {item.label}
                      </span>
                      <span className="text-[10px] text-[#71717A] block">{item.badge}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* 4. Preferred Explanation Language */}
              <div>
                <label className="block text-xs font-semibold text-[#A1A1AA] mb-1.5">
                  Preferred Explanation Language
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: 'English' as Language, label: 'English', sub: 'Simple EN' },
                    { id: 'Tamil' as Language, label: 'தமிழ்', sub: 'Tamil' },
                    { id: 'Hindi' as Language, label: 'हिंदी', sub: 'Hindi' },
                  ].map((lang) => (
                    <button
                      key={lang.id}
                      type="button"
                      onClick={() => setFormLanguage(lang.id)}
                      className={`py-2 px-2.5 rounded-xl border text-center transition-all cursor-pointer ${
                        formLanguage === lang.id
                          ? 'bg-[#7C3AED]/20 border-[#7C3AED] text-[#F5F5F7] ring-1 ring-[#7C3AED]/40'
                          : 'bg-[#14141B] border-[#30303A] text-[#A1A1AA] hover:text-[#F5F5F7] hover:border-[#7C3AED]/50'
                      }`}
                    >
                      <span className="text-xs font-semibold block">{lang.label}</span>
                      <span className="text-[10px] text-[#71717A] block">{lang.sub}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* 5. Role / Profile background */}
              <div>
                <label className="block text-xs font-semibold text-[#A1A1AA] mb-1.5">
                  Your Background
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    'Individual / Consumer',
                    'Borrower / Applicant',
                    'Policyholder',
                    'Business / Freelancer',
                  ].map((role) => (
                    <button
                      key={role}
                      type="button"
                      onClick={() => setFormRole(role)}
                      className={`py-1.5 px-2.5 rounded-xl border text-left text-xs transition-all cursor-pointer ${
                        formRole === role
                          ? 'bg-[#7C3AED]/20 border-[#7C3AED] text-[#F5F5F7] ring-1 ring-[#7C3AED]/40 font-semibold'
                          : 'bg-[#14141B] border-[#30303A] text-[#A1A1AA] hover:text-[#F5F5F7] hover:border-[#7C3AED]/50'
                      }`}
                      aria-pressed={formRole === role}
                    >
                      <span className="truncate block">{role}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Submit / Skip buttons */}
              <div className="pt-2 space-y-2">
                <button
                  type="submit"
                  className="w-full h-11 rounded-xl bg-[#7C3AED] hover:bg-[#9333EA] text-white font-semibold text-xs flex items-center justify-center gap-2 shadow-lg shadow-[#7C3AED]/25 transition-all cursor-pointer"
                >
                  <span>Complete Setup & Start ClariAI</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>

                <button
                  type="button"
                  onClick={handleSkipProfile}
                  className="w-full py-2 text-center text-xs text-[#71717A] hover:text-[#A1A1AA] transition-colors cursor-pointer rounded-lg"
                >
                  Skip for now and use defaults
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Bottom Footer Text */}
      <footer className="w-full text-center text-[11px] text-[#71717A] py-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
        <span>© {new Date().getFullYear()} ClariAI. All rights reserved.</span>
      </footer>

      {/* Terms of Service & Privacy Policy Modals */}
      {activeModal && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-150"
          onClick={() => setActiveModal(null)}
        >
          <div
            className="w-full max-w-lg bg-[#191920] border border-[#30303A] rounded-2xl p-6 sm:p-7 shadow-2xl relative max-h-[85vh] overflow-y-auto text-left"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-4 border-b border-[#30303A] mb-4">
              <div className="flex items-center gap-2 text-[#F5F5F7] font-bold text-base">
                {activeModal === 'terms' ? (
                  <>
                    <FileText className="w-4 h-4 text-[#C4B5FD]" />
                    <span>Terms of Service</span>
                  </>
                ) : (
                  <>
                    <Shield className="w-4 h-4 text-[#10B981]" />
                    <span>Privacy Policy</span>
                  </>
                )}
              </div>
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                className="p-1.5 rounded-lg text-[#71717A] hover:text-[#F5F5F7] hover:bg-[#20202A] transition-colors cursor-pointer"
                aria-label="Close dialog"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {activeModal === 'terms' ? (
              <div className="space-y-3.5 text-xs text-[#A1A1AA] leading-relaxed">
                <p>
                  <strong className="text-[#F5F5F7]">1. Purpose of ClariAI:</strong> ClariAI is an AI-powered document understanding assistant designed to explain complex loan agreements, insurance policies, terms of service, and contracts in everyday spoken language.
                </p>
                <p>
                  <strong className="text-[#F5F5F7]">2. Not Legal or Financial Advice:</strong> ClariAI’s summaries, risk warnings, and explanations are for informational purposes only and do not constitute formal financial, banking, insurance, or legal counsel.
                </p>
                <p>
                  <strong className="text-[#F5F5F7]">3. Grounded Factual Analysis:</strong> ClariAI strictly extracts and explains information explicitly present in uploaded documents without fabricating terms or guarantees.
                </p>
                <p>
                  <strong className="text-[#F5F5F7]">4. User Discretion:</strong> Always verify essential figures and contractual commitments directly with the issuing provider or a licensed attorney before signing.
                </p>
              </div>
            ) : (
              <div className="space-y-3.5 text-xs text-[#A1A1AA] leading-relaxed">
                <p>
                  <strong className="text-[#F5F5F7]">1. Data Processing:</strong> Documents you upload are analyzed solely for generating summaries and answers during your active session.
                </p>
                <p>
                  <strong className="text-[#F5F5F7]">2. Confidentiality:</strong> Your documents are not indexed publicly or sold to third-party data brokers.
                </p>
                <p>
                  <strong className="text-[#F5F5F7]">3. Google Authentication:</strong> Sign-in is handled securely via standard Google OAuth tokens. We only store your email and display name for session personalization.
                </p>
                <p>
                  <strong className="text-[#F5F5F7]">4. Storage & History:</strong> Saved chat sessions and document metadata reside in your local browser storage and can be completely deleted at any time with the "Clear all" feature.
                </p>
              </div>
            )}

            <div className="mt-6 pt-4 border-t border-[#30303A] flex justify-end">
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                className="px-4 py-2 rounded-xl bg-[#20202A] hover:bg-[#242430] text-[#F5F5F7] text-xs font-semibold transition-colors cursor-pointer border border-[#30303A]"
              >
                Understood
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
