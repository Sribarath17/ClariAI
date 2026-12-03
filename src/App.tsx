import React, { useState, useEffect, useRef } from 'react';
import {
  Menu,
  Sparkles,
  ArrowRight,
  ShieldCheck,
  Shield,
  FileText,
  DollarSign,
  History as HistoryIcon,
  HelpCircle,
  AlertCircle,
  RotateCcw,
  CheckCircle2,
  Lock,
  Layers,
  Globe,
  Bookmark,
  Highlighter,
  Share2,
  Maximize2,
  MoreHorizontal,
  Copy,
  Check,
  Gift,
  Columns,
  SlidersHorizontal,
  Plus,
  Trash2,
  LogOut,
  X,
  User,
  ExternalLink,
  Mail,
  MessageSquare,
  Loader2,
  Bell,
  Sun,
  Moon
} from 'lucide-react';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { auth } from './firebase/config';
import { resolveGoogleRedirectResult } from './firebase/googleSignIn';
import { buildStoredUserProfile } from './services/userSession';
import {
  DocumentMetadata,
  DocumentAnalysis,
  Language,
  LoanPreferences,
  InsurancePreferences,
  DocumentCategory,
  SavedHighlight,
  ChatSession,
  ChatMessage,
  UserProfile
} from './types/document';
import { SAMPLE_DOCUMENTS, SAMPLE_ANALYSES } from './data/sampleDocuments';
import { analyzeDocumentAPI } from './services/api';
import { Sidebar } from './components/Sidebar';
import { AnalysisSummaryCard } from './components/AnalysisSummaryCard';
import { NewAnalysisChatView } from './components/NewAnalysisChatView';
import { UploadDropzone } from './components/UploadDropzone';
import { LoadingState } from './components/LoadingState';
import { DocumentViewer } from './components/DocumentViewer';
import { ComparisonView } from './components/ComparisonView';
import { HistoryView } from './components/HistoryView';
import { SettingsModal } from './components/SettingsModal';
import { LoginPage } from './components/LoginPage';
import { ClariAIEmblem } from './components/ClariAILogo';
import { AdminDashboard } from './components/AdminDashboard';
import { AgreementDetectorView } from './components/AgreementDetectorView';
import { BackgroundWaves } from './components/BackgroundWaves';
import { AUTHORIZED_ADMIN_EMAIL } from './types/admin';
import { syncKnowledgeToServer } from './services/adminService';
import { isUserBlocked } from './services/adminService';

const INITIAL_SAVED_HIGHLIGHTS: Record<string, SavedHighlight[]> = {
  'doc-loan-apex-01': [
    {
      id: 'hl-sample-1',
      documentId: 'doc-loan-apex-01',
      pageNumber: 3,
      text: 'In the event of foreclosure through balance transfer to another financial institution within twenty-four (24) months from the initial disbursement date, an exit evaluation fee of 2.50% on the outstanding principal balance shall be levied.',
      color: 'rose',
      categoryTag: 'Potential Risk',
      note: '2.5% exit penalty locks us in for 24 months. Ask lender if this can be waived.',
      createdAt: '2026-10-01T14:35:00.000Z',
    },
    {
      id: 'hl-sample-2',
      documentId: 'doc-loan-apex-01',
      pageNumber: 4,
      text: 'Late Payment Default Interest: In the event of default in timely payment of any monthly installment, penal interest at the rate of 2.0% per month (equivalent to 24.0% per annum compounded monthly) shall be charged on the overdue sum.',
      color: 'amber',
      categoryTag: 'Fee / Cost',
      note: '24% annual penalty compounds monthly. Salary account must maintain buffer before the 5th.',
      createdAt: '2026-10-01T14:38:00.000Z',
    },
    {
      id: 'hl-sample-3',
      documentId: 'doc-loan-apex-01',
      pageNumber: 2,
      text: 'Upfront Processing Fee: Non-refundable administrative fee of 0.50% of the sanctioned loan amount (INR 22,500/- plus applicable Goods and Services Tax of 18%, totaling INR 26,550/-), payable prior to document execution.',
      color: 'indigo',
      categoryTag: 'Important Clause',
      note: 'Total non-refundable fee is ₹26,550 with GST.',
      createdAt: '2026-10-01T14:40:00.000Z',
    },
  ],
  'doc-ins-starshield-02': [
    {
      id: 'hl-sample-4',
      documentId: 'doc-ins-starshield-02',
      pageNumber: 4,
      text: 'Policy applies a compulsory deductible of INR 25,000/- per policy year. The Company is liable only for eligible medical expenses in excess of this aggregate threshold.',
      color: 'amber',
      categoryTag: 'Fee / Cost',
      note: 'First ₹25,000 of hospitalization every year comes out of our own pocket.',
      createdAt: '2026-10-01T11:20:00.000Z',
    },
    {
      id: 'hl-sample-5',
      documentId: 'doc-ins-starshield-02',
      pageNumber: 4,
      text: 'A mandatory co-payment of 10% shall be levied on all approved claims where the treated insured member is aged 60 years or above at the time of hospitalization.',
      color: 'rose',
      categoryTag: 'Potential Risk',
      note: '10% co-payment on senior parents applies to all approved hospital claims.',
      createdAt: '2026-10-01T11:22:00.000Z',
    },
  ],
};

export default function App() {
  const [currentView, setCurrentView] = useState<
    'home' | 'viewer' | 'documents' | 'loan' | 'insurance' | 'history' | 'settings' | 'admin' | 'detector'
  >('home');

  // URL route listener for /admin and /detector
  const [handoffToken, setHandoffToken] = useState<string | null>(null);

  useEffect(() => {
    const handleUrlRoute = () => {
      const path = window.location.pathname.toLowerCase();
      const hash = window.location.hash.toLowerCase();
      const search = window.location.search.toLowerCase();

      // Extension handoff: a single-use token ("?handoff=<opaque token>") that
      // releases the detected agreement. Only the opaque token is in the URL —
      // the text itself is fetched once from the backend, then the token is
      // stripped from the address bar to minimize its lifetime.
      let handoffTokenFromUrl: string | null = null;
      const handoffMatch = window.location.search.match(/(?:(?:^|[?&])handoff=)([a-f0-9]{64})/i);
      if (handoffMatch) {
        handoffTokenFromUrl = handoffMatch[1];
        setHandoffToken(handoffTokenFromUrl);
        try {
          history.replaceState({}, '', window.location.pathname + window.location.hash);
        } catch (e) {}
      }

      // Only open the admin console for the authorized administrator account.
      let isAuthorizedAdmin = false;
      try {
        const stored = localStorage.getItem('clari_ai_auth_user');
        const storedUser = stored ? JSON.parse(stored) : null;
        isAuthorizedAdmin =
          (storedUser?.email || '').toLowerCase().trim() === AUTHORIZED_ADMIN_EMAIL;
      } catch (e) {}

      if (
        (path === '/admin' || hash === '#/admin' || hash === '#admin') &&
        isAuthorizedAdmin
      ) {
        setCurrentView('admin');
      } else if (
        path === '/detector' ||
        hash === '#/detector' ||
        hash === '#detector' ||
        search.includes('view=detector') ||
        search.includes('action=view-detected') ||
        handoffTokenFromUrl !== null
      ) {
        setCurrentView('detector');
      }
    };
    handleUrlRoute();
    window.addEventListener('popstate', handleUrlRoute);
    window.addEventListener('hashchange', handleUrlRoute);
    return () => {
      window.removeEventListener('popstate', handleUrlRoute);
      window.removeEventListener('hashchange', handleUrlRoute);
    };
  }, []);

  const [language, setLanguage] = useState<Language>('English');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [copiedShare, setCopiedShare] = useState(false);
  const [showShareModal, setShowShareModal] = useState(false);
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const [showMoreMenu, setShowMoreMenu] = useState(false);
  const [showSplitDocument, setShowSplitDocument] = useState(true);

  // Stored documents in history (starts empty, saved in localStorage, no mock/dummy docs)
  const [documents, setDocuments] = useState<DocumentMetadata[]>(() => {
    try {
      const stored = localStorage.getItem('clari_ai_documents');
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed)) {
          return parsed.filter(
            (d: any) =>
              !d.id?.startsWith('doc-sample') &&
              d.id !== 'doc-1' &&
              d.id !== 'doc-2' &&
              d.id !== 'doc-3'
          );
        }
      }
    } catch (e) {}
    return [];
  });

  // Saved AI chat sessions (starts empty, saved in localStorage)
  const [chatSessions, setChatSessions] = useState<ChatSession[]>(() => {
    try {
      const stored = localStorage.getItem('clari_ai_chat_sessions');
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch (e) {}
    return [];
  });

  // User Authentication state.
  // IMPORTANT: Do not render the app or login page before Firebase finishes
  // restoring its persisted session — checking auth too early causes a brief
  // incorrect login flash on refresh or after a redirect sign-in.
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(() => {
    try {
      const stored = localStorage.getItem('clari_ai_auth_user');
      if (stored) return JSON.parse(stored);
    } catch (e) {}
    return null;
  });
  const [isAuthReady, setIsAuthReady] = useState(false);
  // Verified Google user returned via redirect whose onboarding isn't finished.
  const [redirectPendingUser, setRedirectPendingUser] = useState<UserProfile | null>(null);

  const handleSignOut = () => {
    // Clear the real Firebase session (not just the local mirror), so the
    // next sign-in starts from a genuinely signed-out state.
    try {
      signOut(auth);
    } catch (e) {}
    setCurrentUser(null);
    setRedirectPendingUser(null);
    try {
      localStorage.removeItem('clari_ai_auth_user');
    } catch (e) {}
  };

  // Firebase authentication lifecycle:
  // 1. Resolve any in-progress Google redirect sign-in exactly once at boot.
  // 2. Subscribe to onAuthStateChanged so refreshes restore the session and
  //    sign-outs (from any tab) return the user to the login page.
  useEffect(() => {
    let cancelled = false;
    let unsubscribe: (() => void) | null = null;

    const persistUser = (profile: UserProfile) => {
      try {
        localStorage.setItem('clari_ai_auth_user', JSON.stringify(profile));
      } catch (e) {}
    };

    const clearPersistedUser = () => {
      try {
        localStorage.removeItem('clari_ai_auth_user');
      } catch (e) {}
    };

    (async () => {
      try {
        const redirectUser = await resolveGoogleRedirectResult();
        if (cancelled) return;
        if (redirectUser && redirectUser.email) {
          const profile = buildStoredUserProfile({
            uid: redirectUser.uid,
            email: redirectUser.email,
            displayName: redirectUser.displayName ?? null,
            photoURL: redirectUser.photoURL ?? null,
          });
          if (profile.profileCompleted) {
            // Redirect sign-in came back with an already-set-up account.
            persistUser(profile);
            setCurrentUser(profile);
            if (profile.preferredLanguage) setLanguage(profile.preferredLanguage);
          } else {
            // Fresh account: hand off to the onboarding step (no re-sign-in).
            setRedirectPendingUser(profile);
          }
        }
      } catch (err) {
        // A failed redirect resume is NOT an authentication failure — the
        // user simply lands on the login page. Log the code; keep it visible.
        const code = (err as { code?: string })?.code || 'unknown';
        console.warn(`[ClariAI Auth] Redirect sign-in could not be resumed (${code}).`);
      }

      if (cancelled) return;
      unsubscribe = onAuthStateChanged(auth, (fbUser) => {
        if (!fbUser) {
          // Genuine signed-out state (sign-out happened here or in another tab).
          setCurrentUser((prev) => {
            if (prev) clearPersistedUser();
            return null;
          });
          setRedirectPendingUser(null);
          setIsAuthReady(true);
          return;
        }
        if (!fbUser.email) {
          setIsAuthReady(true);
          return;
        }
        const profile = buildStoredUserProfile({
          uid: fbUser.uid,
          email: fbUser.email,
          displayName: fbUser.displayName ?? null,
          photoURL: fbUser.photoURL ?? null,
        });
        if (profile.profileCompleted) {
          // Restored session (refresh) — reconnect the richer local profile
          // only when the identity actually differs from what is loaded.
          setCurrentUser((prev) => {
            if (prev?.uid === profile.uid && prev.email === profile.email) return prev;
            persistUser(profile);
            return profile;
          });
          if (profile.preferredLanguage) setLanguage(profile.preferredLanguage);
        } else if (profile.uid !== redirectPendingUser?.uid) {
          // Authenticated but onboarding not yet completed → show onboarding.
          setRedirectPendingUser(profile);
        }
        setIsAuthReady(true);
      });
    })();

    return () => {
      cancelled = true;
      if (unsubscribe) unsubscribe();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleUpdateProfile = (updated: UserProfile) => {
    setCurrentUser(updated);
    if (updated.preferredLanguage) {
      setLanguage(updated.preferredLanguage);
    }
    try {
      localStorage.setItem('clari_ai_auth_user', JSON.stringify(updated));
      localStorage.setItem('clari_ai_profile_' + updated.email, JSON.stringify(updated));
    } catch (e) {}
  };

  // Admin block enforcement: after a user signs in (or a session is restored),
  // verify their Firestore account status. A blocked ('suspended') account is
  // signed out immediately and shown a blocked notice. The administrator
  // account is exempt.
  const [blockedAccountEmail, setBlockedAccountEmail] = useState<string | null>(null);
  useEffect(() => {
    let cancelled = false;
    const checkBlockStatus = async () => {
      if (!currentUser?.uid) return;
      const email = (currentUser.email || '').toLowerCase().trim();
      if (email === AUTHORIZED_ADMIN_EMAIL.toLowerCase().trim()) return;
      const blocked = await isUserBlocked(currentUser.uid);
      if (cancelled || !blocked) return;
      try {
        signOut(auth);
      } catch (e) {}
      try {
        localStorage.removeItem('clari_ai_auth_user');
      } catch (e) {}
      setCurrentUser(null);
      setRedirectPendingUser(null);
      setBlockedAccountEmail(currentUser.email);
    };
    checkBlockStatus();
    return () => {
      cancelled = true;
    };
  }, [currentUser]);

  const [activeSessionId, setActiveSessionId] = useState<string>(() => 'chat-' + Date.now());
  const [activeMessages, setActiveMessages] = useState<ChatMessage[]>([]);
  const [activeDocument, setActiveDocument] = useState<DocumentMetadata | null>(null);
  const [activeAnalysis, setActiveAnalysis] = useState<DocumentAnalysis | null>(null);
  const [chatSessionKey, setChatSessionKey] = useState<number>(0);
  const [clearedNotice, setClearedNotice] = useState(false);

  const handleSessionUpdated = (
    sessionId: string,
    messages: ChatMessage[],
    doc?: DocumentMetadata | null
  ) => {
    setActiveMessages(messages);
    if (!messages || messages.length === 0) return;

    const firstUserMsg = messages.find((m) => m.role === 'user');
    let title = 'Conversation';
    if (doc?.name) {
      title = doc.name.replace(/\.[^/.]+$/, '').replace(/_/g, ' ');
    } else if (firstUserMsg?.text) {
      const clean = firstUserMsg.text.trim().replace(/\s+/g, ' ');
      title = clean.slice(0, 36) + (clean.length > 36 ? '...' : '');
    }

    setChatSessions((prev) => {
      const now = new Date().toISOString();
      const existingIdx = prev.findIndex((s) => s.id === sessionId);
      let updated: ChatSession[];
      if (existingIdx >= 0) {
        updated = prev.map((s, idx) =>
          idx === existingIdx
            ? {
                ...s,
                messages,
                updatedAt: now,
                activeDocument: doc !== undefined ? doc : s.activeDocument,
                title:
                  s.title && s.title !== 'New conversation' && s.title !== 'Conversation'
                    ? s.title
                    : title,
              }
            : s
        );
      } else {
        const newSession: ChatSession = {
          id: sessionId,
          title,
          createdAt: now,
          updatedAt: now,
          messages,
          activeDocument: doc || null,
        };
        updated = [newSession, ...prev];
      }
      try {
        localStorage.setItem('clari_ai_chat_sessions', JSON.stringify(updated));
      } catch (e) {}
      return updated;
    });
  };

  const handleStartNewChat = () => {
    // If the active conversation had messages, ensure it was saved to chatSessions before starting new chat
    if (activeMessages.length > 0) {
      handleSessionUpdated(activeSessionId, activeMessages, activeDocument);
    }
    const newId = 'chat-' + Date.now();
    setActiveSessionId(newId);
    setActiveMessages([]);
    setActiveDocument(null);
    setActiveAnalysis(null);
    setCurrentView('home');
    setChatSessionKey((prev) => prev + 1);
  };

  // The sidebar advertises "Ctrl+K" for "New chat" — implement the real shortcut
  // so the badge is not cosmetic. Kept in a ref so the listener never holds a
  // stale snapshot of the conversation state.
  const newChatShortcutRef = useRef(handleStartNewChat);
  newChatShortcutRef.current = handleStartNewChat;
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && (e.key === 'k' || e.key === 'K')) {
        e.preventDefault();
        // Ignore while the user is typing if a modifier-free flow is expected —
        // Ctrl+K is safe to trigger even inside inputs (mirrors browser UX).
        newChatShortcutRef.current();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleSelectChatSession = (sessionId: string) => {
    // If currently talking in a different session with messages, save it first
    if (activeMessages.length > 0 && activeSessionId !== sessionId) {
      handleSessionUpdated(activeSessionId, activeMessages, activeDocument);
    }
    const found = chatSessions.find((s) => s.id === sessionId);
    if (found) {
      setActiveSessionId(found.id);
      setActiveMessages(found.messages);
      setActiveDocument(found.activeDocument || null);
      setCurrentView('home');
      setChatSessionKey((prev) => prev + 1);
    }
  };

  const handleDeleteChatSession = (sessionId: string) => {
    setChatSessions((prev) => {
      const updated = prev.filter((s) => s.id !== sessionId);
      try {
        localStorage.setItem('clari_ai_chat_sessions', JSON.stringify(updated));
      } catch (e) {}
      return updated;
    });

    if (activeSessionId === sessionId) {
      handleStartNewChat();
    }
  };

  const handleClearAllHistory = () => {
    setChatSessions([]);
    setDocuments([]);
    try {
      localStorage.removeItem('clari_ai_chat_sessions');
      localStorage.removeItem('clari_ai_documents');
    } catch (e) {}
    const newId = 'chat-' + Date.now();
    setActiveSessionId(newId);
    setActiveMessages([]);
    setActiveDocument(null);
    setActiveAnalysis(null);
    setCurrentView('home');
    setChatSessionKey((prev) => prev + 1);
    setClearedNotice(true);
    setTimeout(() => setClearedNotice(false), 3000);
  };

  // Saved user highlights map (documentId -> SavedHighlight[])
  const [savedHighlightsMap, setSavedHighlightsMap] = useState<Record<string, SavedHighlight[]>>(() => {
    try {
      const stored = localStorage.getItem('clari_ai_highlights');
      if (stored) {
        return { ...INITIAL_SAVED_HIGHLIGHTS, ...JSON.parse(stored) };
      }
    } catch (e) {
      console.warn('Could not read saved highlights from localStorage:', e);
    }
    return INITIAL_SAVED_HIGHLIGHTS;
  });

  // Privacy: locally cached documents, chats and highlights are scoped to a
  // single account on this browser. If a different account signs in on the
  // same browser, discard the previous account's cached data instead of
  // exposing it to the new user.
  useEffect(() => {
    if (!currentUser) return;
    try {
      const email = currentUser.email.toLowerCase().trim();
      const owner = localStorage.getItem('clari_ai_data_owner');
      if (!owner) {
        localStorage.setItem('clari_ai_data_owner', email);
        return;
      }
      if (owner !== email) {
        localStorage.removeItem('clari_ai_documents');
        localStorage.removeItem('clari_ai_chat_sessions');
        localStorage.removeItem('clari_ai_highlights');
        localStorage.setItem('clari_ai_data_owner', email);
        setDocuments([]);
        setChatSessions([]);
        setSavedHighlightsMap(INITIAL_SAVED_HIGHLIGHTS);
      }
    } catch (e) {}
  }, [currentUser]);

  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisError, setAnalysisError] = useState<string | null>(null);
  // Monotonic request id used so stale async analyses (user switched document,
  // language or view while a request was in-flight) can never overwrite the
  // analysis state that belongs to the *current* selection.
  const analysisReqId = useRef(0);
  const [highlightedClause, setHighlightedClause] = useState<string | null>(null);

  // Jump target when clicking "View in Document" from saved highlight
  const [jumpTarget, setJumpTarget] = useState<{ page: number; text: string } | null>(null);

  // Question to auto-ask in chat when clicking "Explain with AI" from saved highlight
  const [chatPromptFromHighlight, setChatPromptFromHighlight] = useState<string | null>(null);

  // Active document's saved highlights
  const currentSavedHighlights = (activeDocument && savedHighlightsMap[activeDocument.id]) || [];

  const handleSaveHighlight = (highlightData: {
    text: string;
    pageNumber: number;
    color: 'amber' | 'emerald' | 'rose' | 'indigo';
    note?: string;
    categoryTag: 'Important Clause' | 'Potential Risk' | 'Fee / Cost' | 'Question to Ask' | 'General';
  }) => {
    if (!activeDocument) return;

    const newHighlight: SavedHighlight = {
      ...highlightData,
      id: 'hl-' + Date.now(),
      documentId: activeDocument.id,
      createdAt: new Date().toISOString(),
    };

    setSavedHighlightsMap((prev) => {
      const currentList = prev[activeDocument.id] || [];
      const updated = [newHighlight, ...currentList];
      const nextMap = { ...prev, [activeDocument.id]: updated };
      try {
        localStorage.setItem('clari_ai_highlights', JSON.stringify(nextMap));
      } catch (e) {}
      return nextMap;
    });
  };

  const handleDeleteHighlight = (highlightId: string) => {
    if (!activeDocument) return;

    setSavedHighlightsMap((prev) => {
      const currentList = prev[activeDocument.id] || [];
      const updated = currentList.filter((h) => h.id !== highlightId);
      const nextMap = { ...prev, [activeDocument.id]: updated };
      try {
        localStorage.setItem('clari_ai_highlights', JSON.stringify(nextMap));
      } catch (e) {}
      return nextMap;
    });
  };

  const handleUpdateHighlightNote = (highlightId: string, note: string) => {
    if (!activeDocument) return;

    setSavedHighlightsMap((prev) => {
      const currentList = prev[activeDocument.id] || [];
      const updated = currentList.map((h) => (h.id === highlightId ? { ...h, note } : h));
      const nextMap = { ...prev, [activeDocument.id]: updated };
      try {
        localStorage.setItem('clari_ai_highlights', JSON.stringify(nextMap));
      } catch (e) {}
      return nextMap;
    });
  };

  const handleJumpToDocument = (pageNumber: number, text: string) => {
    setJumpTarget({ page: pageNumber, text });
    setHighlightedClause(text);
    const viewerAnchor = document.getElementById('document-viewer-anchor');
    if (viewerAnchor) {
      viewerAnchor.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const handleAskAboutHighlight = (text: string) => {
    setChatPromptFromHighlight(`Please explain this highlighted clause in very simple English and tell me what risks or benefits it has for me: "${text}"`);
    const chatAnchor = document.getElementById('chat-panel-anchor');
    if (chatAnchor) {
      chatAnchor.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  };

  // Adds a document to the history list AND persists it so it survives a page
  // reload. Every upload path funnels through this helper.
  const addDocumentToHistory = (doc: DocumentMetadata) => {
    setDocuments((prev) => {
      const exists = prev.some((d) => d.id === doc.id);
      const updated = exists ? prev : [doc, ...prev];
      try {
        localStorage.setItem('clari_ai_documents', JSON.stringify(updated));
      } catch (e) {}
      return updated;
    });
  };

  const handleStartAnalysis = async (
    doc: DocumentMetadata,
    userPrefs?: LoanPreferences | InsurancePreferences | null
  ) => {
    setIsAnalyzing(true);
    setAnalysisError(null);
    setActiveDocument(doc);
    setCurrentView('viewer');
    addDocumentToHistory(doc);
    const startReqId = ++analysisReqId.current;

    try {
      const result = await analyzeDocumentAPI({
        documentText: doc.rawText,
        fileBase64: doc.fileBase64,
        mimeType: doc.mimeType,
        fileName: doc.name,
        category: doc.category,
        language,
        userRequirements: userPrefs,
        documentId: doc.id,
      });

      if (analysisReqId.current !== startReqId) return;
      setActiveAnalysis(result);
    } catch (err: any) {
      if (analysisReqId.current !== startReqId) return;
      console.error('Analysis error:', err);
      if (SAMPLE_ANALYSES[doc.id]) {
        // Sample documents keep their bundled walkthrough, but it is clearly
        // labelled as sample data (never presented as a live AI response).
        setActiveAnalysis({ ...SAMPLE_ANALYSES[doc.id], isSampleData: true });
      } else {
        setActiveAnalysis(null);
        setAnalysisError(
          err.message || 'We couldn’t read this document. Please try another file or a clearer scan.'
        );
      }
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleQuickLoadSample = (sample: DocumentMetadata) => {
    setActiveDocument(sample);
    if (SAMPLE_ANALYSES[sample.id]) {
      setActiveAnalysis(SAMPLE_ANALYSES[sample.id]);
      setCurrentView('viewer');
    } else {
      handleStartAnalysis(sample);
    }
  };

  const handleLanguageChange = async (newLang: Language) => {
    setLanguage(newLang);
    if (activeDocument && activeAnalysis && newLang !== language) {
      setIsAnalyzing(true);
      // Version the request so a slow response for a previous document/language
      // can never overwrite the analysis displayed for the current one.
      const langReqId = ++analysisReqId.current;
      try {
        const result = await analyzeDocumentAPI({
          documentText: activeDocument.rawText,
          fileBase64: activeDocument.fileBase64,
          mimeType: activeDocument.mimeType,
          fileName: activeDocument.name,
          category: activeDocument.category,
          language: newLang,
          documentId: activeDocument.id,
        });
        if (analysisReqId.current !== langReqId) return;
        setActiveAnalysis(result);
      } catch (err) {
        console.warn('Language switch translation failed:', err);
        // Keep the previously displayed analysis; a failed re-translation must
        // not blank out existing output.
      } finally {
        if (analysisReqId.current === langReqId) setIsAnalyzing(false);
      }
    }
  };

  const handleDeleteDocument = (id: string) => {
    setDocuments((prev) => {
      const updated = prev.filter((d) => d.id !== id);
      try {
        localStorage.setItem('clari_ai_documents', JSON.stringify(updated));
      } catch (e) {}
      return updated;
    });
    if (activeDocument?.id === id) {
      // Pick the next document from the post-deletion list (not the stale
      // pre-update closure value).
      const nextDoc = documents.find((d) => d.id !== id);
      if (nextDoc) {
        setActiveDocument(nextDoc);
        setActiveAnalysis(null);
      } else {
        setActiveDocument(null);
        setActiveAnalysis(null);
        setCurrentView('home');
      }
    }
  };

  const handleOpenFromHistory = (id: string) => {
    const doc = documents.find((d) => d.id === id);
    if (doc) {
      setActiveDocument(doc);
      if (SAMPLE_ANALYSES[doc.id]) {
        setActiveAnalysis(SAMPLE_ANALYSES[doc.id]);
      } else {
        handleStartAnalysis(doc);
      }
      setCurrentView('viewer');
    }
  };

  const handleShare = async () => {
    try {
      if (navigator.clipboard) {
        await navigator.clipboard.writeText(window.location.href);
      }
    } catch (e) {}
    setCopiedShare(true);
    setShowShareModal(true);
    setTimeout(() => setCopiedShare(false), 2500);
  };

  // Wait for Firebase to finish restoring the persisted session before any
  // route decision — prevents a brief incorrect redirect to the login page.
  if (!isAuthReady) {
    return (
      <div className="min-h-screen w-full bg-[#0B0B0F] text-[#F5F5F7] flex flex-col items-center justify-center px-4 select-none relative overflow-hidden font-sans">
        <div
          className="pointer-events-none absolute -top-40 left-1/2 -translate-x-1/2 w-[580px] h-[380px] bg-[#7C3AED]/15 blur-[120px] rounded-full"
          aria-hidden="true"
        />
        <ClariAIEmblem size={64} idSuffix="boot" />
        <div className="flex items-center gap-2.5 mt-5 text-zinc-500 text-xs font-medium">
          <Loader2 className="w-3.5 h-3.5 animate-spin text-[#C4B5FD]" />
          <span>Preparing ClariAI…</span>
        </div>
      </div>
    );
  }

  // Blocked account screen: shown after the admin blocks this user mid-session
  // or when a blocked account attempts to sign in.
  if (blockedAccountEmail) {
    return (
      <div className="min-h-screen w-full bg-[#0B0B0F] text-[#F5F5F7] flex flex-col items-center justify-center px-4 select-none relative overflow-hidden font-sans">
        <div
          className="pointer-events-none absolute -top-40 left-1/2 -translate-x-1/2 w-[580px] h-[380px] bg-[#EF4444]/10 blur-[120px] rounded-full"
          aria-hidden="true"
        />
        <div className="bg-[#191920] border border-[#30303A] rounded-3xl p-8 sm:p-10 max-w-sm w-full text-center space-y-4 shadow-2xl shadow-black/80">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-rose-950 border border-rose-800/60 flex items-center justify-center">
            <Lock className="w-7 h-7 text-rose-400" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-[#F5F5F7]">Account Blocked</h1>
            <p className="text-xs text-[#A1A1AA] mt-1.5 leading-relaxed">
              The administrator has blocked this ClariAI account
              {blockedAccountEmail ? (
                <span className="block font-mono text-[#C4B5FD] mt-1.5 break-all">{blockedAccountEmail}</span>
              ) : null}
              . You have been signed out automatically.
            </p>
          </div>
          <p className="text-[11px] text-[#71717A] leading-relaxed">
            If you believe this is a mistake, please contact the ClariAI administrator by email to request unblocking.
          </p>
          <button
            type="button"
            onClick={() => setBlockedAccountEmail(null)}
            className="w-full py-2.5 rounded-full bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-xs font-bold transition-all cursor-pointer shadow-md shadow-purple-900/40 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#C4B5FD]"
          >
            OK
          </button>
        </div>
      </div>
    );
  }

  // Extension handoff for signed-out visitors.
  // The one-time handoff token IS the authorization for this single document
  // read (server validates + deletes it, and it grants no identity or role).
  // Blocking this behind the login wall would force the user to re-paste the
  // agreement text — the exact failure the "Open in Full ClariAI App" flow
  // exists to remove. The detector view is rendered standalone in guest mode;
  // it only calls the public token-scoped endpoints and persists nothing user
  // side, and sign-in remains fully preserved for every other route.
  if (!currentUser && handoffToken) {
    return (
      <div className="min-h-screen bg-[#0B0B0F] text-[#F5F5F7] font-sans clariai-bg-mesh">
        <div className="border-b border-[#30303A] bg-[#14141B] px-6 py-2.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs text-[#A1A1AA]">
            <span className="text-[#A1A1AA]">Agreement received securely from the ClariAI browser extension.</span>
            <span className="text-[#71717A] hidden sm:inline">Sign in to save this analysis to your history.</span>
          </div>
          <a
            href="/"
            className="shrink-0 rounded-lg bg-[#7C3AED] hover:bg-[#9333EA] transition-colors px-3 py-1.5 text-xs font-semibold text-white"
          >
            Sign in
          </a>
        </div>
        <AgreementDetectorView handoffToken={handoffToken} />
      </div>
    );
  }

  if (!currentUser) {
    return (
      <LoginPage
        initialPendingUser={redirectPendingUser}
        onSignInSuccess={(user) => {
          setRedirectPendingUser(null);
          setCurrentUser(user);
          if (user.preferredLanguage) {
            setLanguage(user.preferredLanguage);
          }
          try {
            localStorage.setItem('clari_ai_auth_user', JSON.stringify(user));
          } catch (e) {}
        }}
      />
    );
  }

  return (
    <div className="min-h-screen bg-[#0B0B0F] text-[#F5F5F7] flex flex-col md:flex-row antialiased font-sans clariai-bg-mesh">
      {/* Sidebar Navigation */}
      <Sidebar
        currentView={currentView}
        onNavigate={(view) => {
          setCurrentView(view);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        language={language}
        onLanguageChange={handleLanguageChange}
        isOpen={sidebarOpen}
        onToggle={() => setSidebarOpen(!sidebarOpen)}
        chatSessions={chatSessions}
        activeSessionId={activeSessionId}
        onSelectChatSession={handleSelectChatSession}
        onDeleteChatSession={handleDeleteChatSession}
        onClearAllChats={handleClearAllHistory}
        onNewChat={handleStartNewChat}
        documents={documents}
        onSelectDocument={handleOpenFromHistory}
        activeDocId={activeDocument?.id}
        userEmail={currentUser.email}
        displayName={currentUser.displayName}
        onSignOut={handleSignOut}
      />

      {/* Main Content Canvas — waves render behind every page view */}
      <div className="flex-1 md:ml-64 flex flex-col min-h-screen bg-[#0B0B0F] relative">
        <BackgroundWaves />
        {/* Top Navbar Header (#14141B) */}
        <header className="sticky top-0 z-30 flex items-center justify-between px-3 sm:px-6 py-2.5 bg-[#14141B]/95 backdrop-blur-md border-b border-[#30303A]">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              onClick={() => setSidebarOpen(true)}
              className="p-1.5 rounded-lg text-[#A1A1AA] hover:text-[#F5F5F7] hover:bg-[#191920] md:hidden cursor-pointer"
              aria-label="Open sidebar"
            >
              <Menu className="w-5 h-5" />
            </button>

            {/* Document/View Title in Header */}
            <div className="flex items-center gap-2 min-w-0">
              {currentView === 'home' ? (
                <div className="flex items-center gap-2">
                  <ClariAIEmblem size={20} idSuffix="header" />
                  <div className="flex items-center tracking-tight">
                    <span className="text-xs sm:text-sm font-bold text-[#F5F5F7]">Clari</span>
                    <span className="text-xs sm:text-sm font-extrabold text-[#7C3AED] ml-0.5">
                      AI
                    </span>
                  </div>
                </div>
              ) : (
                <span className="text-xs sm:text-sm font-semibold text-[#F5F5F7] truncate max-w-[280px] sm:max-w-md">
                  {currentView === 'viewer'
                    ? activeDocument?.name.replace('.pdf', '').replace(/_/g, ' ') || 'Document Analysis'
                    : currentView === 'loan'
                    ? 'Loan Analysis & Trade-off Comparison'
                    : currentView === 'insurance'
                    ? 'Insurance Analysis & Comparison'
                    : currentView === 'history'
                    ? 'Document History & Library'
                    : currentView === 'admin'
                    ? 'Admin Portal'
                    : currentView === 'detector'
                    ? 'Automatic Agreement & T&C Detector'
                    : 'ClariAI Settings'}
                </span>
              )}
            </div>
          </div>

          {/* Right Header Action Icons */}
          <div className="flex items-center gap-1.5 sm:gap-2">
            {/* Theme Indicator (Dark Theme Reference) */}
            <div
              className="px-2 py-1 rounded-full bg-[#191920] border border-[#30303A] text-[#A1A1AA] hidden sm:flex items-center gap-1 text-[11px]"
              title="ClariAI Dark Theme Active"
            >
              <Moon className="w-3.5 h-3.5 text-[#C4B5FD]" />
            </div>

            {/* Notifications Bell */}
            <button
              type="button"
              onClick={() => {
                setCurrentView('history');
              }}
              className="p-1.5 rounded-lg text-[#A1A1AA] hover:text-[#F5F5F7] hover:bg-[#191920] border border-[#30303A] transition-colors cursor-pointer"
              title="Recent Activity & Notifications"
              aria-label="Recent Activity & Notifications"
            >
              <Bell className="w-4 h-4" />
            </button>

            {/* New Chat Button */}
            <button
              type="button"
              onClick={handleStartNewChat}
              className="px-2.5 py-1 rounded-full bg-[#191920] hover:bg-[#20202A] text-[#F5F5F7] text-xs font-semibold flex items-center gap-1.5 border border-[#30303A] transition-colors cursor-pointer"
              title="Start a fresh chat"
            >
              <Plus className="w-3.5 h-3.5 text-[#C4B5FD]" />
              <span>New chat</span>
            </button>

            {currentView === 'viewer' && (
              <button
                type="button"
                onClick={() => setShowSplitDocument(!showSplitDocument)}
                className={`p-1.5 rounded-lg text-xs font-medium transition-colors hidden sm:flex items-center gap-1.5 cursor-pointer ${
                  showSplitDocument
                    ? 'bg-[#191920] text-[#C4B5FD] border border-[#7C3AED]'
                    : 'text-[#A1A1AA] hover:text-[#F5F5F7] hover:bg-[#191920]'
                }`}
                title="Toggle split document preview"
              >
                <Columns className="w-4 h-4" />
                <span className="text-[11px]">{showSplitDocument ? 'Split View' : 'Single Column'}</span>
              </button>
            )}

            {/* Fullscreen / Expand */}
            <button
              type="button"
              onClick={() => {
                if (!document.fullscreenElement) {
                  document.documentElement.requestFullscreen().catch(() => {});
                } else {
                  document.exitFullscreen().catch(() => {});
                }
              }}
              className="p-1.5 rounded-lg text-[#A1A1AA] hover:text-[#F5F5F7] hover:bg-[#191920] transition-colors hidden sm:block cursor-pointer"
              title="Fullscreen"
            >
              <Maximize2 className="w-4 h-4" />
            </button>

            {/* Share Button (CSS selector 2) */}
            <button
              type="button"
              onClick={handleShare}
              className={`px-3 py-1 rounded-full text-xs font-semibold flex items-center gap-1.5 border transition-all duration-150 cursor-pointer ${
                copiedShare
                  ? 'bg-emerald-950/80 text-emerald-300 border-emerald-600/70 shadow-xs ring-1 ring-emerald-500/30'
                  : 'bg-[#191920] hover:bg-[#20202A] text-[#F5F5F7] border-[#30303A]'
              }`}
              title="Share ClariAI workspace"
            >
              {copiedShare ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Copied!</span>
                </>
              ) : (
                <>
                  <Share2 className="w-3.5 h-3.5 text-[#C4B5FD]" />
                  <span>Share</span>
                </>
              )}
            </button>

            {/* More Options */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setShowMoreMenu(!showMoreMenu)}
                className="p-1.5 rounded-lg text-[#A1A1AA] hover:text-[#F5F5F7] hover:bg-[#191920] transition-colors cursor-pointer"
                title="More options"
              >
                <MoreHorizontal className="w-4 h-4" />
              </button>

              {showMoreMenu && (
                <>
                  <div
                    className="fixed inset-0 z-40"
                    onClick={() => setShowMoreMenu(false)}
                  />
                  <div className="absolute right-0 top-9 w-56 z-50 bg-[#191920] border border-[#30303A] rounded-xl p-1.5 shadow-2xl shadow-black/80 animate-in fade-in zoom-in-95 duration-150 text-left">
                    <button
                      type="button"
                      onClick={() => {
                        setCurrentView('settings');
                        setShowMoreMenu(false);
                      }}
                      className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs text-[#A1A1AA] hover:text-[#F5F5F7] hover:bg-[#20202A] transition-colors cursor-pointer"
                    >
                      <SlidersHorizontal className="w-3.5 h-3.5 text-[#C4B5FD]" />
                      <span>Preferences & Settings</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setCurrentView('history');
                        setShowMoreMenu(false);
                      }}
                      className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs text-[#A1A1AA] hover:text-[#F5F5F7] hover:bg-[#20202A] transition-colors cursor-pointer"
                    >
                      <HistoryIcon className="w-3.5 h-3.5 text-[#A1A1AA]" />
                      <span>Document History</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (!document.fullscreenElement) {
                          document.documentElement.requestFullscreen().catch(() => {});
                        } else {
                          document.exitFullscreen().catch(() => {});
                        }
                        setShowMoreMenu(false);
                      }}
                      className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs text-[#A1A1AA] hover:text-[#F5F5F7] hover:bg-[#20202A] transition-colors cursor-pointer"
                    >
                      <Maximize2 className="w-3.5 h-3.5 text-[#A1A1AA]" />
                      <span>Toggle Fullscreen</span>
                    </button>
                  </div>
                </>
              )}
            </div>

            {/* User Profile & Sign out in header (matching Screen 1 badge) */}
            <div className="flex items-center gap-1.5 pl-1.5 border-l border-[#30303A] relative">
              {/* Profile Avatar Button */}
              <button
                type="button"
                onClick={() => setShowProfileMenu(!showProfileMenu)}
                className={`w-7 h-7 rounded-full bg-[#7C3AED] text-white font-bold text-xs flex items-center justify-center shadow-xs ring-1 transition-all cursor-pointer ${
                  showProfileMenu
                    ? 'ring-2 ring-[#C4B5FD] scale-105 shadow-md shadow-[#7C3AED]/30'
                    : 'ring-[#30303A] hover:ring-[#7C3AED]'
                }`}
                title={`Profile: ${currentUser.displayName || currentUser.email}`}
              >
                {(currentUser.displayName || currentUser.email).substring(0, 2).toUpperCase()}
              </button>
              <button
                type="button"
                onClick={handleSignOut}
                className="p-1.5 rounded-lg text-[#71717A] hover:text-[#EF4444] hover:bg-[#191920] transition-colors cursor-pointer"
                title="Sign out of ClariAI"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>

              {/* Functional User Profile Dropdown Popover */}
              {showProfileMenu && (
                <>
                  <div
                    className="fixed inset-0 z-40"
                    onClick={() => setShowProfileMenu(false)}
                  />
                  <div className="absolute right-0 top-9 w-72 z-50 bg-[#191920] border border-[#30303A] rounded-2xl p-4 shadow-2xl shadow-black/80 animate-in fade-in zoom-in-95 duration-150 text-left">
                    <div className="flex items-center gap-3 pb-3 border-b border-[#30303A]">
                      <div className="w-10 h-10 rounded-full bg-[#7C3AED] text-white font-bold text-sm flex items-center justify-center shadow-md ring-2 ring-[#7C3AED]/40 shrink-0">
                        {(currentUser.displayName || currentUser.email).substring(0, 2).toUpperCase()}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-bold text-[#F5F5F7] truncate">
                          {currentUser.displayName || 'ClariAI User'}
                        </p>
                        <p className="text-[11px] text-[#A1A1AA] truncate">
                          {currentUser.email}
                        </p>
                        <span className="inline-block mt-1 text-[10px] bg-[#242430] text-[#C4B5FD] border border-[#30303A] px-1.5 py-0.5 rounded-sm font-medium">
                          {currentUser.role || 'Individual / Borrower'}
                        </span>
                      </div>
                    </div>

                    {/* Quick Language Switcher */}
                    <div className="py-2.5 border-b border-[#30303A]">
                      <div className="flex items-center justify-between text-[11px] text-[#A1A1AA] mb-1.5">
                        <span className="flex items-center gap-1 font-medium">
                          <Globe className="w-3 h-3 text-[#C4B5FD]" />
                          <span>Language</span>
                        </span>
                        <span className="text-[#71717A] text-[10px]">{language}</span>
                      </div>
                      <div className="grid grid-cols-3 gap-1">
                        {(['English', 'Tamil', 'Hindi'] as Language[]).map((lng) => (
                          <button
                            key={lng}
                            type="button"
                            onClick={() => {
                              handleLanguageChange(lng);
                              handleUpdateProfile({ ...currentUser, preferredLanguage: lng });
                            }}
                            className={`py-1 px-1.5 rounded-lg text-[10px] font-semibold transition-colors cursor-pointer text-center ${
                              language === lng
                                ? 'bg-[#7C3AED] text-[#F5F5F7] shadow-xs'
                                : 'bg-[#14141B] text-[#A1A1AA] hover:text-[#F5F5F7] hover:bg-[#20202A]'
                            }`}
                          >
                            {lng === 'English' ? 'EN' : lng === 'Tamil' ? 'தமிழ்' : 'हिंदी'}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Profile Menu Actions */}
                    <div className="py-1.5 space-y-0.5">
                      <button
                        type="button"
                        onClick={() => {
                          setCurrentView('settings');
                          setShowProfileMenu(false);
                        }}
                        className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs text-[#A1A1AA] hover:text-[#F5F5F7] hover:bg-[#20202A] transition-colors text-left cursor-pointer"
                      >
                        <User className="w-3.5 h-3.5 text-[#A1A1AA]" />
                        <span>Profile & Preferences</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          handleStartNewChat();
                          setShowProfileMenu(false);
                        }}
                        className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs text-[#A1A1AA] hover:text-[#F5F5F7] hover:bg-[#20202A] transition-colors text-left cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5 text-[#C4B5FD]" />
                        <span>New Chat Session</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          handleClearAllHistory();
                          setShowProfileMenu(false);
                        }}
                        className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs text-[#71717A] hover:text-[#EF4444] hover:bg-[#2A1518] transition-colors text-left cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5 text-[#71717A]" />
                        <span>Clear All History</span>
                      </button>
                    </div>

                    {/* Admin Console Shortcut (For authorized administrator) */}
                    {currentUser.email.toLowerCase().trim() === AUTHORIZED_ADMIN_EMAIL && (
                      <div className="py-2 border-b border-[#30303A]">
                        <button
                          type="button"
                          onClick={() => {
                            setShowProfileMenu(false);
                            window.history.pushState({}, '', `${window.location.pathname}#/admin`);
                            setCurrentView('admin');
                          }}
                          className="w-full flex items-center justify-between px-2.5 py-2 rounded-xl bg-[#242430] border border-[#30303A] text-[#C4B5FD] hover:text-[#F5F5F7] hover:bg-[#7C3AED]/20 transition-colors text-xs font-semibold cursor-pointer"
                        >
                          <div className="flex items-center gap-2">
                            <Shield className="w-3.5 h-3.5 text-[#C4B5FD]" />
                            <span>Admin Console</span>
                          </div>
                          <span className="text-[9px] px-1.5 py-0.5 rounded-sm bg-[#7C3AED] text-white uppercase font-mono">
                            Admin
                          </span>
                        </button>
                      </div>
                    )}

                    {/* Sign Out Button */}
                    <div className="pt-2 border-t border-[#30303A]">
                      <button
                        type="button"
                        onClick={() => {
                          handleSignOut();
                          setShowProfileMenu(false);
                        }}
                        className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-xl text-xs font-semibold text-[#EF4444] hover:bg-[#2A1518] transition-colors text-left cursor-pointer"
                      >
                        <LogOut className="w-3.5 h-3.5" />
                        <span>Sign out</span>
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        </header>

        {/* Content Views */}
        <main className="flex-1 relative z-10">
          {/* 1. HOME / GENERAL AI ASSISTANT CHAT & DOCUMENT ANALYZER */}
          {currentView === 'home' && (
            <NewAnalysisChatView
              key={chatSessionKey}
              sessionId={activeSessionId}
              initialMessages={activeMessages}
              onSessionUpdated={handleSessionUpdated}
              onDocumentReady={(doc) => {
                setActiveDocument(doc);
                setDocuments((prev) => {
                  const exists = prev.some((d) => d.id === doc.id);
                  const updated = exists ? prev : [doc, ...prev];
                  try {
                    localStorage.setItem('clari_ai_documents', JSON.stringify(updated));
                  } catch (e) {}
                  return updated;
                });
              }}
              onQuickLoadSample={handleQuickLoadSample}
              language={language}
              onOpenViewer={(doc) => {
                setActiveDocument(doc);
                if (SAMPLE_ANALYSES[doc.id]) {
                  setActiveAnalysis(SAMPLE_ANALYSES[doc.id]);
                } else {
                  handleStartAnalysis(doc);
                }
                setCurrentView('viewer');
              }}
              activeDocument={activeDocument}
              onClearActiveDocument={() => {
                setActiveDocument(null);
                setActiveAnalysis(null);
              }}
              onNavigateView={(view) => setCurrentView(view as any)}
              recentDocuments={documents}
            />
          )}

          {/* 2. VIEWER & ANALYSIS VIEW */}
          {currentView === 'viewer' && (
            <div className="p-3 sm:p-4 max-w-7xl mx-auto w-full">
              {analysisError && !isAnalyzing && (
                <div className="mb-4 flex items-start gap-3 rounded-xl border border-rose-800/60 bg-rose-950/40 px-4 py-3 text-sm text-rose-100">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
                  <div className="min-w-0">
                    <p className="font-semibold">Analysis failed</p>
                    <p className="break-words text-rose-200/90">{analysisError}</p>
                  </div>
                </div>
              )}
              {isAnalyzing ? (
                <LoadingState
                  fileName={activeDocument?.name || 'Uploaded Document'}
                  category={activeDocument?.category || 'Document'}
                />
              ) : activeDocument ? (
            <div className="space-y-6">
                {/* Structured analysis summary (data already fetched per document) */}
                {activeAnalysis && (
                  <AnalysisSummaryCard
                    analysis={activeAnalysis}
                    onJumpToSection={(text) => {
                      setHighlightedClause(text);
                      const viewerAnchor = document.getElementById('document-viewer-anchor');
                      if (viewerAnchor) viewerAnchor.scrollIntoView({ behavior: 'smooth' });
                    }}
                    onDismiss={() => setActiveAnalysis(null)}
                  />
                )}
                <div className={`grid grid-cols-1 ${showSplitDocument ? 'lg:grid-cols-12' : 'lg:grid-cols-1'} gap-6 items-start`}>
                  {/* LEFT: Document Preview (sticky reader with sentence highlighting) */}
                  {showSplitDocument && (
                    <div
                      id="document-viewer-anchor"
                      className="lg:col-span-5 h-[calc(100vh-100px)] sticky top-16 hidden lg:block"
                    >
                      <DocumentViewer
                        document={activeDocument}
                        highlightedSection={highlightedClause}
                        onClearHighlight={() => setHighlightedClause(null)}
                        savedHighlights={currentSavedHighlights}
                        onSaveHighlight={handleSaveHighlight}
                        onDeleteHighlight={handleDeleteHighlight}
                        activeJumpTarget={jumpTarget}
                      />
                    </div>
                  )}

                  {/* Structured analysis summary (data already fetched per document) */}

                  {/* RIGHT: Real Gemini AI Chat Assistant */}
                  <div className={`${showSplitDocument ? 'lg:col-span-7' : 'max-w-3xl mx-auto'} w-full`}>
                    <NewAnalysisChatView
                      key={chatSessionKey}
                      sessionId={activeSessionId}
                      initialMessages={activeMessages}
                      onSessionUpdated={handleSessionUpdated}
                      onDocumentReady={(doc) => {
                        setActiveDocument(doc);
                        setDocuments((prev) => {
                          const exists = prev.some((d) => d.id === doc.id);
                          const updated = exists ? prev : [doc, ...prev];
                          try {
                            localStorage.setItem('clari_ai_documents', JSON.stringify(updated));
                          } catch (e) {}
                          return updated;
                        });
                      }}
                      onQuickLoadSample={handleQuickLoadSample}
                      language={language}
                      onOpenViewer={(doc) => {
                        setActiveDocument(doc);
                        setCurrentView('viewer');
                      }}
                      activeDocument={activeDocument}
                      onClearActiveDocument={() => {
                        setActiveDocument(null);
                        setActiveAnalysis(null);
                        setCurrentView('home');
                      }}
                      onNavigateView={(view) => setCurrentView(view as any)}
                      recentDocuments={documents}
                    />
                  </div>
                </div>
              </div>
              ) : (
                <div className="text-center py-16">
                  <p className="text-zinc-400 text-sm">No document selected.</p>
                  <button
                    onClick={() => setCurrentView('home')}
                    className="mt-3 px-4 py-2 rounded-full bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-xs font-semibold cursor-pointer transition-colors"
                  >
                    Go to Chat
                  </button>
                </div>
              )}
            </div>
          )}

          {/* 3. LOAN ANALYSIS & COMPARISON */}
          {currentView === 'loan' && (
            <div className="p-4 sm:p-6">
              <ComparisonView
                category="Loan"
                availableDocuments={documents}
                language={language}
                onOpenAnalysis={handleOpenFromHistory}
                onBack={() => setCurrentView('home')}
              />
            </div>
          )}

          {/* 4. INSURANCE ANALYSIS & COMPARISON */}
          {currentView === 'insurance' && (
            <div className="p-4 sm:p-6">
              <ComparisonView
                category="Insurance"
                availableDocuments={documents}
                language={language}
                onOpenAnalysis={handleOpenFromHistory}
                onBack={() => setCurrentView('home')}
              />
            </div>
          )}

          {/* 5A. HISTORY VIEW — chats + uploaded documents only (no upload zone) */}
          {currentView === 'history' && (
            <div className="p-4 sm:p-6">
              <HistoryView
                documents={documents}
                chatSessions={chatSessions}
                onOpenAnalysis={handleOpenFromHistory}
                onDeleteDocument={handleDeleteDocument}
                onSelectChatSession={handleSelectChatSession}
                onDeleteChatSession={handleDeleteChatSession}
                onClearAllHistory={handleClearAllHistory}
                onStartNew={handleStartNewChat}
              />
            </div>
          )}

          {/* 5B. DOCUMENT LIBRARY VIEW — upload zone + documents only (no chat history) */}
          {currentView === 'documents' && (
            <div className="p-4 sm:p-6">
              {/* Dedicated document upload entry point (loan / insurance prefs,
                  drag & drop) — feeds the same analysis pipeline as chat attachments */}
              <div className="mb-6">
                <UploadDropzone
                  onDocumentReady={handleStartAnalysis}
                  onQuickLoadSample={handleQuickLoadSample}
                  language={language}
                />
              </div>
              <HistoryView
                mode="library"
                documents={documents}
                chatSessions={[]}
                onOpenAnalysis={handleOpenFromHistory}
                onDeleteDocument={handleDeleteDocument}
                onSelectChatSession={handleSelectChatSession}
                onDeleteChatSession={handleDeleteChatSession}
                onClearAllHistory={handleClearAllHistory}
                onStartNew={handleStartNewChat}
              />
            </div>
          )}

          {/* 6. SETTINGS VIEW */}
          {currentView === 'settings' && (
            <div className="p-4 sm:p-6">
              <SettingsModal
                language={language}
                onLanguageChange={handleLanguageChange}
                userEmail={currentUser.email}
                userProfile={currentUser}
                onUpdateProfile={handleUpdateProfile}
                onSignOut={handleSignOut}
              />
            </div>
          )}

          {/* 7. SECURE ADMIN PAGE (authorized administrator only) */}
          {currentView === 'admin' &&
            currentUser.email.toLowerCase().trim() === AUTHORIZED_ADMIN_EMAIL && (
            <AdminDashboard
              currentUserEmail={currentUser.email}
              currentUserId={currentUser.uid}
              onExitAdmin={() => {
                window.history.pushState({}, '', window.location.pathname);
                setCurrentView('home');
              }}
              onSyncKnowledgeToAI={async (items) => {
                const result = await syncKnowledgeToServer(items);
                if (!result.success) {
                  console.warn('Knowledge sync failed:', result.error);
                }
              }}
            />
          )}

          {/* 8. AUTOMATIC AGREEMENT & T&C DETECTOR */}
          {currentView === 'detector' && (
            <AgreementDetectorView
              handoffToken={handoffToken}
              onOpenInViewer={({ name, rawText, category, analysis }) => {
                const newDoc: DocumentMetadata = {
                  id: 'doc-tc-' + Date.now(),
                  name,
                  category: (category as DocumentCategory) || 'General Document',
                  fileType: 'text/plain',
                  fileSize: rawText.length,
                  pageCount: Math.max(1, Math.ceil(rawText.length / 1500)),
                  uploadedAt: new Date().toISOString(),
                  status: 'completed',
                  rawText,
                };
                addDocumentToHistory(newDoc);
                setActiveDocument(newDoc);
                if (analysis) {
                  setActiveAnalysis(analysis);
                }
                setCurrentView('viewer');
              }}
            />
          )}
        </main>
      </div>

      {/* Floating Notification when history is cleared */}
      {clearedNotice && (
        <div className="fixed bottom-6 right-6 z-50 px-4 py-2.5 rounded-xl bg-[#191920] border border-[#30303A] text-[#F5F5F7] text-xs font-medium shadow-2xl flex items-center gap-2.5 animate-in fade-in slide-in-from-bottom-3">
          <Trash2 className="w-4 h-4 text-[#EF4444] shrink-0" />
          <span>All history and recent chats have been deleted.</span>
        </div>
      )}

      {/* Share Workspace Modal */}
      {showShareModal && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-150"
          onClick={() => setShowShareModal(false)}
        >
          <div
            className="w-full max-w-md bg-[#191920] border border-[#30303A] rounded-2xl p-6 shadow-2xl relative text-left"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-center justify-between pb-4 border-b border-[#30303A] mb-4">
              <div className="flex items-center gap-2 text-[#F5F5F7] font-bold text-sm">
                <Share2 className="w-4 h-4 text-[#C4B5FD]" />
                <span>Share ClariAI Workspace</span>
              </div>
              <button
                type="button"
                onClick={() => setShowShareModal(false)}
                className="p-1 rounded-lg text-[#71717A] hover:text-[#F5F5F7] hover:bg-[#20202A] transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-[#A1A1AA] mb-4 leading-relaxed">
              Anyone with this link can access ClariAI to analyze documents, evaluate trade-offs, and get plain-English explanations.
            </p>

            {/* URL Display with Copy Button */}
            <div className="flex items-center gap-2 p-2 rounded-xl bg-[#14141B] border border-[#30303A] mb-4">
              <input
                type="text"
                readOnly
                value={window.location.href}
                className="flex-1 bg-transparent text-xs text-[#F5F5F7] font-mono focus:outline-hidden px-2 select-all truncate"
              />
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(window.location.href);
                  setCopiedShare(true);
                  setTimeout(() => setCopiedShare(false), 2000);
                }}
                className="px-3 py-1.5 rounded-lg bg-[#7C3AED] hover:bg-[#9333EA] text-white text-xs font-semibold flex items-center gap-1.5 transition-colors shrink-0 cursor-pointer"
              >
                {copiedShare ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-300" />
                    <span>Copied!</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copy</span>
                  </>
                )}
              </button>
            </div>

            {/* Share Targets */}
            <div className="space-y-2">
              <span className="text-[11px] font-semibold text-[#71717A] uppercase tracking-wider block">
                Quick Share
              </span>
              <div className="grid grid-cols-2 gap-2">
                <a
                  href={`https://api.whatsapp.com/send?text=${encodeURIComponent(
                    'Analyze loans, insurance, and contracts with ClariAI: ' + window.location.href
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-2 p-2.5 rounded-xl bg-[#14141B] hover:bg-[#20202A] border border-[#30303A] text-xs text-[#F5F5F7] transition-colors"
                >
                  <MessageSquare className="w-3.5 h-3.5 text-emerald-400" />
                  <span>WhatsApp</span>
                </a>

                <a
                  href={`mailto:?subject=${encodeURIComponent(
                    'ClariAI Document Assistant'
                  )}&body=${encodeURIComponent(
                    'Here is the link to ClariAI: ' + window.location.href
                  )}`}
                  className="flex items-center gap-2 p-2.5 rounded-xl bg-[#14141B] hover:bg-[#20202A] border border-[#30303A] text-xs text-[#F5F5F7] transition-colors"
                >
                  <Mail className="w-3.5 h-3.5 text-[#C4B5FD]" />
                  <span>Email</span>
                </a>
              </div>
            </div>

            {/* Close Button */}
            <div className="mt-5 pt-3 border-t border-[#30303A] flex justify-end">
              <button
                type="button"
                onClick={() => setShowShareModal(false)}
                className="px-4 py-1.5 rounded-xl bg-[#20202A] hover:bg-[#242430] text-white text-xs font-semibold transition-colors cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
