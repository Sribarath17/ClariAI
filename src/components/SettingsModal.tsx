import React, { useState } from 'react';
import {
  Settings,
  Globe,
  Lock,
  Sparkles,
  Shield,
  Check,
  X,
  LogOut,
  User,
  CheckCircle2
} from 'lucide-react';
import { Language, UserProfile } from '../types/document';
import { getApiBase, setApiBaseOverride, checkBackendHealth } from '../services/apiBase';

interface SettingsModalProps {
  language: Language;
  onLanguageChange: (lang: Language) => void;
  userEmail?: string;
  userProfile?: UserProfile | null;
  onUpdateProfile?: (updated: UserProfile) => void;
  onClose?: () => void;
  onSignOut?: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  language,
  onLanguageChange,
  userEmail = '',
  userProfile,
  onUpdateProfile,
  onClose,
  onSignOut,
}) => {
  const [displayName, setDisplayName] = useState(userProfile?.displayName || userEmail.split('@')[0]);
  const [role, setRole] = useState(userProfile?.role || 'Individual / Borrower');
  const [primaryGoal, setPrimaryGoal] = useState(userProfile?.primaryGoal || 'Loans & Mortgages');
  const [savedSuccess, setSavedSuccess] = useState(false);

  const [backendUrl, setBackendUrl] = useState(() => getApiBase());
  const [backendStatus, setBackendStatus] = useState<{
    checking: boolean;
    message?: string;
    ok?: boolean;
  }>({ checking: false });

  const handleSaveBackend = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = setApiBaseOverride(backendUrl);
    if (!res.ok) {
      setBackendStatus({ checking: false, ok: false, message: res.error });
      return;
    }
    setBackendStatus({ checking: true });
    const health = await checkBackendHealth(res.value);
    if (health.ok) {
      setBackendStatus({
        checking: false,
        ok: true,
        message: health.geminiConfigured
          ? 'Connected to ClariAI backend (AI active).'
          : 'Connected to backend, but GEMINI_API_KEY is not configured on the server.',
      });
    } else {
      setBackendStatus({
        checking: false,
        ok: false,
        message: health.error || 'Could not verify backend health.',
      });
    }
  };

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    if (!onUpdateProfile) return;

    const updated: UserProfile = {
      uid: userProfile?.uid || 'user-' + Date.now(),
      email: userProfile?.email || userEmail,
      displayName: displayName.trim() || userEmail.split('@')[0],
      role,
      primaryGoal,
      preferredLanguage: language,
      profileCompleted: true,
      createdAt: userProfile?.createdAt || new Date().toISOString(),
    };

    onUpdateProfile(updated);
    setSavedSuccess(true);
    setTimeout(() => setSavedSuccess(false), 2500);
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6 pb-12 px-3 sm:px-4 pt-4">
      <div className="border-b border-[#30303A] pb-4 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[#F5F5F7] tracking-tight flex items-center gap-2">
            <Settings className="w-6 h-6 text-[#C4B5FD]" />
            Preferences & Settings
          </h1>
          <p className="text-xs text-[#A1A1AA] mt-1">
            Configure profile preferences, explanation languages, and security commitments.
          </p>
        </div>
      </div>

      {/* Member Profile Section */}
      <div className="bg-[#191920] rounded-2xl border border-[#30303A] p-6 space-y-4 shadow-xl">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-[#F5F5F7] font-bold text-sm">
            <User className="w-4 h-4 text-[#C4B5FD]" />
            <span>Profile & Persona</span>
          </div>
          {savedSuccess && (
            <span className="text-xs text-[#10B981] font-semibold flex items-center gap-1 animate-in fade-in">
              <Check className="w-3.5 h-3.5" />
              Profile updated
            </span>
          )}
        </div>

        <form onSubmit={handleSaveProfile} className="space-y-4 pt-1">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#A1A1AA] mb-1.5">
                Display Name
              </label>
              <input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                required
                className="w-full h-10 px-3 rounded-xl bg-[#14141B] border border-[#30303A] text-[#F5F5F7] text-xs placeholder:text-[#71717A] focus:outline-hidden focus:border-[#7C3AED]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#A1A1AA] mb-1.5">
                Verified Google Account
              </label>
              <div className="flex items-center justify-between h-10 px-3 rounded-xl bg-[#14141B] border border-[#30303A] text-xs text-[#A1A1AA]">
                <span className="truncate">{userEmail}</span>
                <span className="flex items-center gap-1 text-[11px] text-[#10B981] shrink-0 font-medium">
                  <CheckCircle2 className="w-3 h-3" />
                  Verified
                </span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#A1A1AA] mb-1.5">
                Primary Goal / Focus
              </label>
              <select
                value={primaryGoal}
                onChange={(e) => setPrimaryGoal(e.target.value)}
                className="w-full h-10 px-3 rounded-xl bg-[#14141B] border border-[#30303A] text-[#F5F5F7] text-xs focus:outline-hidden focus:border-[#7C3AED]"
              >
                <option value="Loans & Mortgages">Loans & Mortgages</option>
                <option value="Insurance Policies">Insurance Policies</option>
                <option value="Contracts & Agreements">Contracts & Agreements</option>
                <option value="General AI Assistant">General AI Assistant</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#A1A1AA] mb-1.5">
                User Background
              </label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value)}
                className="w-full h-10 px-3 rounded-xl bg-[#14141B] border border-[#30303A] text-[#F5F5F7] text-xs focus:outline-hidden focus:border-[#7C3AED]"
              >
                <option value="Individual / Borrower">Individual / Borrower</option>
                <option value="Policyholder">Policyholder</option>
                <option value="Business / Freelancer">Business / Freelancer</option>
                <option value="Student / Researcher">Student / Researcher</option>
              </select>
            </div>
          </div>

          {onUpdateProfile && (
            <div className="flex justify-end pt-1">
              <button
                type="submit"
                className="px-5 py-2.5 rounded-full bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-xs font-semibold transition-all shadow-md shadow-purple-900/30 cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#C4B5FD] disabled:cursor-not-allowed disabled:opacity-60"
              >
                Save Profile Changes
              </button>
            </div>
          )}
        </form>
      </div>

      {/* Language Selection */}
      <div className="bg-[#191920] rounded-2xl border border-[#30303A] p-6 space-y-4 shadow-xl">
        <div className="flex items-center gap-2 text-[#F5F5F7] font-bold text-sm">
          <Globe className="w-4 h-4 text-[#C4B5FD]" />
          <span>Default Language for Explanations</span>
        </div>
        <p className="text-xs text-[#A1A1AA]">
          The original document stays in its original text, while all summaries, warnings, and trade-off insights are rendered in your chosen language.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {[
            { id: 'English' as Language, label: 'English', native: 'English', desc: 'Everyday Simple English' },
            { id: 'Tamil' as Language, label: 'Tamil', native: 'தமிழ்', desc: 'எளிய தமிழ் விளக்கம்' },
            { id: 'Hindi' as Language, label: 'Hindi', native: 'हिंदी', desc: 'सरल हिंदी स्पष्टीकरण' },
          ].map((item) => (
            <button
              key={item.id}
              onClick={() => onLanguageChange(item.id)}
              className={`p-4 rounded-xl border text-left transition-all cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#7C3AED] ${
                language === item.id
                  ? 'bg-[#7C3AED]/15 border-[#7C3AED] ring-2 ring-[#7C3AED]/30'
                  : 'bg-[#14141B] border-[#30303A] hover:border-[#7C3AED]/40 hover:bg-[#20202A] text-[#A1A1AA]'
              }`}
              aria-pressed={language === item.id}
            >
              <div className="flex items-center justify-between mb-1">
                <span className="font-bold text-[#F5F5F7] text-sm">{item.native}</span>
                {language === item.id && <Check className="w-4 h-4 text-[#C4B5FD]" />}
              </div>
              <span className="text-xs text-[#A1A1AA] block">{item.desc}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Simple English Standard */}
      <div className="bg-[#191920] rounded-2xl border border-[#30303A] p-6 space-y-3 shadow-xl">
        <div className="flex items-center gap-2 text-[#F5F5F7] font-bold text-sm">
          <Sparkles className="w-4 h-4 text-[#C4B5FD]" />
          <span>Backend AI Connection</span>
        </div>
        <p className="text-xs text-[#A1A1AA] leading-relaxed">
          Leave blank when running via the integrated ClariAI server, or set an HTTPS backend URL (or <code className="text-[#C4B5FD]">http://localhost:3000</code>) when using static hosting.
        </p>
        <form onSubmit={handleSaveBackend} className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            value={backendUrl}
            onChange={(e) => setBackendUrl(e.target.value)}
            placeholder="https://your-clariai-server.com or http://localhost:3000"
            className="flex-1 h-10 px-3 rounded-xl bg-[#14141B] border border-[#30303A] text-[#F5F5F7] text-xs font-mono placeholder:text-[#71717A] focus:outline-hidden focus:border-[#7C3AED]"
          />
          <button
            type="submit"
            disabled={backendStatus.checking}
            className="px-4 h-10 rounded-xl bg-[#7C3AED] hover:bg-[#6D28D9] disabled:opacity-50 text-white text-xs font-semibold transition-colors cursor-pointer shrink-0"
          >
            {backendStatus.checking ? 'Checking...' : 'Save & Verify'}
          </button>
        </form>
        {backendStatus.message && (
          <p className={`text-xs ${backendStatus.ok ? 'text-[#10B981]' : 'text-[#EF4444]'}`}>
            {backendStatus.message}
          </p>
        )}
      </div>

      {/* Simple English Standard */}
      <div className="bg-[#191920] rounded-2xl border border-[#30303A] p-6 space-y-3 shadow-xl">
        <div className="flex items-center gap-2 text-[#F5F5F7] font-bold text-sm">
          <Sparkles className="w-4 h-4 text-[#C4B5FD]" />
          <span>Simple English Guarantee</span>
        </div>
        <p className="text-xs text-[#A1A1AA] leading-relaxed">
          ClariAI strictly enforces accessibility rules. Complex legal terms are converted into practical everyday sentences.
        </p>
        <div className="p-3.5 rounded-xl bg-[#14141B] border border-[#30303A] text-xs text-[#A1A1AA] space-y-1.5">
          <p>
            <strong className="text-[#F5F5F7]">Legal:</strong> "Prepayment charges shall be applicable pursuant to Section 4."
          </p>
          <p>
            <strong className="text-[#10B981]">ClariAI:</strong> "You may have to pay an extra fee if you repay the loan early."
          </p>
        </div>
      </div>

      {/* Privacy Notice */}
      <div className="bg-[#191920] rounded-2xl border border-[#30303A] p-6 space-y-3 shadow-xl">
        <div className="flex items-center gap-2 text-[#F5F5F7] font-bold text-sm">
          <Lock className="w-4 h-4 text-[#10B981]" />
          <span>Privacy & Security Notice</span>
        </div>
        <p className="text-xs text-[#A1A1AA] leading-relaxed">
          “Your document is analyzed to provide this explanation. Do not upload highly sensitive information unless you are comfortable sharing it with the configured AI service.”
        </p>
        <div className="text-xs text-[#71717A] space-y-1 pt-1">
          <p>• Documents are processed in-memory for your active session.</p>
          <p>• No public indexing or external document publishing.</p>
          <p>• Verified with session ID: <code className="text-[#C4B5FD]">{userEmail}</code></p>
        </div>
      </div>

      {/* Account & Session Management */}
      <div className="bg-[#191920] rounded-2xl border border-[#30303A] p-6 space-y-3 shadow-xl">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-[#F5F5F7] font-bold text-sm">Account & Security</h3>
            <p className="text-xs text-[#A1A1AA] mt-0.5">
              Signed in as <strong className="text-[#F5F5F7]">{userEmail}</strong>
            </p>
          </div>
          {onSignOut && (
            <button
              type="button"
              onClick={onSignOut}
              className="px-4 py-2 rounded-full bg-[#EF4444]/10 hover:bg-[#EF4444]/20 text-[#EF4444] border border-[#EF4444]/30 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-rose-400/70"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
