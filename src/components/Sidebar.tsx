import React from 'react';
import {
  Home,
  Plus,
  Search,
  PanelLeftClose,
  FileText,
  DollarSign,
  ShieldCheck,
  History,
  Settings,
  Sparkles,
  Globe,
  Trash2,
  MessageSquare,
  LogOut,
  Shield,
  Layers
} from 'lucide-react';
import { Language, DocumentMetadata, ChatSession } from '../types/document';
import { AUTHORIZED_ADMIN_EMAIL } from '../types/admin';
import { ClariAIEmblem } from './ClariAILogo';

interface SidebarProps {
  currentView: 'home' | 'viewer' | 'documents' | 'loan' | 'insurance' | 'history' | 'settings' | 'admin' | 'detector';
  onNavigate: (view: 'home' | 'viewer' | 'documents' | 'loan' | 'insurance' | 'history' | 'settings' | 'admin' | 'detector') => void;
  language: Language;
  onLanguageChange: (lang: Language) => void;
  isOpen: boolean;
  onToggle: () => void;
  userEmail?: string;
  displayName?: string;
  chatSessions?: ChatSession[];
  activeSessionId?: string | null;
  onSelectChatSession?: (sessionId: string) => void;
  onDeleteChatSession?: (sessionId: string) => void;
  onClearAllChats?: () => void;
  onNewChat?: () => void;
  documents?: DocumentMetadata[];
  onSelectDocument?: (id: string) => void;
  activeDocId?: string;
  onSignOut?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  currentView,
  onNavigate,
  language,
  onLanguageChange,
  isOpen,
  onToggle,
  userEmail = '',
  displayName,
  chatSessions = [],
  activeSessionId,
  onSelectChatSession,
  onDeleteChatSession,
  onClearAllChats,
  onNewChat,
  onSignOut,
}) => {
  const isAuthorizedAdmin = userEmail.toLowerCase().trim() === AUTHORIZED_ADMIN_EMAIL.toLowerCase().trim();

  const navItems = [
    { id: 'home' as const, label: 'Home', icon: Home },
    { id: 'detector' as const, label: 'Agreement Analysis', icon: FileText },
    { id: 'loan' as const, label: 'Loan Analysis', icon: DollarSign },
    { id: 'insurance' as const, label: 'Insurance Analysis', icon: ShieldCheck },
    { id: 'documents' as const, label: 'Documents', icon: Layers },
    { id: 'history' as const, label: 'History', icon: History },
    { id: 'settings' as const, label: 'Settings', icon: Settings },
  ];

  const userInitials = displayName
    ? displayName.split(' ').map((n) => n[0]).join('').substring(0, 2).toUpperCase()
    : (userEmail.substring(0, 2) || 'SB').toUpperCase();

  return (
    <>
      {/* Mobile Backdrop */}
      {isOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/80 backdrop-blur-xs md:hidden"
          onClick={onToggle}
          aria-hidden="true"
        />
      )}

      {/* Main Sidebar (#111116) */}
      <aside
        className={`fixed top-0 bottom-0 left-0 z-50 flex w-64 flex-col bg-[#111116] border-r border-[#30303A] transition-transform duration-200 ease-in-out md:translate-x-0 ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Top Header: Brand + Search + Collapse Toggle */}
        <div className="flex items-center justify-between px-4 py-3.5 border-b border-[#30303A]">
          <button
            onClick={() => {
              if (onNewChat) onNewChat();
              else onNavigate('home');
            }}
            className="flex items-center gap-2.5 text-left group focus:outline-hidden cursor-pointer"
          >
            <ClariAIEmblem size={24} idSuffix="sidebar" />
            <div className="flex items-center tracking-tight">
              <span className="text-sm font-bold text-[#F5F5F7]">
                Clari
              </span>
              <span className="text-sm font-extrabold text-[#7C3AED] ml-0.5">
                AI
              </span>
            </div>
          </button>

          <div className="flex items-center gap-1">
            <button
              onClick={() => onNavigate('history')}
              className="p-1.5 rounded-lg text-[#A1A1AA] hover:text-[#F5F5F7] hover:bg-[#191920] transition-colors cursor-pointer focus-visible:outline-hidden focus-visible:ring-1 focus-visible:ring-[#7C3AED]"
              title="Search and view history"
              aria-label="Search and view history"
            >
              <Search className="w-4 h-4" />
            </button>
            <button
              onClick={onToggle}
              className="p-1.5 rounded-lg text-[#A1A1AA] hover:text-[#F5F5F7] hover:bg-[#191920] transition-colors cursor-pointer md:hidden focus-visible:outline-hidden focus-visible:ring-1 focus-visible:ring-[#7C3AED]"
              title="Toggle sidebar"
              aria-label="Toggle sidebar"
            >
              <PanelLeftClose className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Action Button: "+ New chat" */}
        <div className="px-3 pt-3 pb-1.5">
          <button
            onClick={() => {
              if (onNewChat) onNewChat();
              else onNavigate('home');
              if (window.innerWidth < 768) onToggle();
            }}
            className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer bg-[#191920] hover:bg-[#20202A] text-[#F5F5F7] border border-[#30303A] shadow-xs"
          >
            <div className="flex items-center gap-2">
              <Plus className="w-4 h-4 text-[#C4B5FD]" />
              <span>New Chat</span>
            </div>
            <span className="text-[10px] text-[#71717A] bg-[#242430] px-1.5 py-0.5 rounded-md font-mono">
              Ctrl+K
            </span>
          </button>
        </div>

        {/* Primary Navigation Menu */}
        <div className="px-3 py-1 space-y-1 text-xs">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = currentView === item.id;
            return (
              <button
                key={item.id}
                onClick={() => {
                  onNavigate(item.id);
                  if (window.innerWidth < 768) onToggle();
                }}
                className={`w-full flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-medium transition-all cursor-pointer focus-visible:outline-hidden ${
                  isActive
                    ? 'bg-[#7C3AED] text-[#F5F5F7] shadow-sm font-semibold'
                    : 'text-[#A1A1AA] hover:text-[#F5F5F7] hover:bg-[#191920]'
                }`}
              >
                <Icon className={`w-4 h-4 ${isActive ? 'text-[#F5F5F7]' : 'text-[#A1A1AA]'}`} />
                <span>{item.label}</span>
              </button>
            );
          })}

          {/* Admin Panel Button (Visible for authorized administrator) */}
          {isAuthorizedAdmin && (
            <button
              onClick={() => {
                onNavigate('admin');
                if (window.innerWidth < 768) onToggle();
              }}
              className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium transition-all cursor-pointer focus-visible:outline-hidden ${
                currentView === 'admin'
                  ? 'bg-[#7C3AED] text-[#F5F5F7] shadow-sm font-semibold'
                  : 'text-[#A1A1AA] hover:text-[#F5F5F7] hover:bg-[#191920]'
              }`}
            >
              <div className="flex items-center gap-3">
                <Shield className={`w-4 h-4 ${currentView === 'admin' ? 'text-[#F5F5F7]' : 'text-[#C4B5FD]'}`} />
                <span>Admin Panel</span>
              </div>
              <span className={`text-[9px] px-1.5 py-0.2 rounded-sm font-mono uppercase ${
                currentView === 'admin' ? 'bg-[#9333EA] text-white' : 'bg-[#242430] text-[#C4B5FD]'
              }`}>
                Admin
              </span>
            </button>
          )}
        </div>

        {/* Recents Section (Saved chat conversations) */}
        <div className="flex-1 overflow-y-auto px-3 py-2.5 space-y-2 border-t border-[#30303A] mt-2">
          <div className="flex items-center justify-between px-2 pb-1 text-[10px] font-semibold text-[#71717A] uppercase tracking-wider">
            <span>Recents</span>
            {chatSessions.length > 0 && onClearAllChats && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onClearAllChats();
                }}
                className="flex items-center gap-1 text-[10px] text-[#71717A] hover:text-[#EF4444] px-1.5 py-0.5 rounded transition-colors cursor-pointer"
                title="Delete all recent chats"
                aria-label="Delete all recent chats"
              >
                <Trash2 className="w-2.5 h-2.5" />
                <span>Clear</span>
              </button>
            )}
          </div>

          {chatSessions.length === 0 ? (
            <div className="px-2 py-3 text-center">
              <p className="text-[11px] text-[#71717A] italic">No recent chats</p>
            </div>
          ) : (
            <div className="space-y-0.5">
              {chatSessions.slice(0, 10).map((session) => {
                const isActive = activeSessionId === session.id && currentView === 'home';
                const hasDoc = Boolean(session.activeDocument);

                return (
                  <div
                    key={session.id}
                    className={`group w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-[#191920] text-[#F5F5F7] font-medium border border-[#30303A]'
                        : 'text-[#A1A1AA] hover:text-[#F5F5F7] hover:bg-[#191920]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        onSelectChatSession?.(session.id);
                        if (window.innerWidth < 768) onToggle();
                      }}
                      className="flex-1 text-left flex items-center gap-2 truncate min-w-0 mr-1 cursor-pointer"
                      title={session.title}
                    >
                      {hasDoc ? (
                        <FileText className="w-3.5 h-3.5 text-[#C4B5FD] shrink-0" />
                      ) : (
                        <MessageSquare className="w-3.5 h-3.5 text-[#71717A] shrink-0" />
                      )}
                      <span className="truncate">{session.title}</span>
                    </button>

                    {onDeleteChatSession && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onDeleteChatSession(session.id);
                        }}
                        className="opacity-0 group-hover:opacity-100 p-1 hover:text-[#EF4444] hover:bg-[#20202A] rounded text-[#71717A] transition-opacity cursor-pointer shrink-0"
                        title="Delete chat"
                        aria-label={`Delete chat: ${session.title}`}
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Language Selector Pill */}
        <div className="px-3 pt-2 pb-1.5 border-t border-[#30303A]">
          <div className="flex items-center justify-between px-2 text-[10px] font-semibold text-[#71717A] uppercase tracking-wider mb-1.5">
            <span className="flex items-center gap-1">
              <Globe className="w-3 h-3" /> Language
            </span>
            <span className="text-[#C4B5FD] text-[10px] font-medium">{language}</span>
          </div>
          <div className="grid grid-cols-3 gap-1 bg-[#14141B] p-1 rounded-xl border border-[#30303A]">
            {(['English', 'Tamil', 'Hindi'] as Language[]).map((lang) => (
              <button
                key={lang}
                onClick={() => onLanguageChange(lang)}
                className={`py-1 text-[11px] rounded-lg transition-colors cursor-pointer ${
                  language === lang
                    ? 'bg-[#7C3AED] text-[#F5F5F7] font-semibold shadow-xs'
                    : 'font-medium text-[#A1A1AA] hover:text-[#F5F5F7] hover:bg-[#20202A]'
                }`}
              >
                {lang === 'Tamil' ? 'தமிழ்' : lang === 'Hindi' ? 'हिंदी' : 'EN'}
              </button>
            ))}
          </div>
        </div>

        {/* Bottom User Profile Section matching Reference Image */}
        <div className="p-3 border-t border-[#30303A] bg-[#111116]">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-full bg-[#7C3AED] text-white font-bold text-xs flex items-center justify-center ring-1 ring-[#30303A] shrink-0 shadow-xs">
                {userInitials}
              </div>
              <div className="truncate">
                <p className="text-xs font-semibold text-[#F5F5F7] truncate">
                  {displayName || userEmail.split('@')[0] || 'User'}
                </p>
                <p className="text-[10px] text-[#71717A]">Free Tier</p>
              </div>
            </div>

            {onSignOut && (
              <button
                type="button"
                onClick={onSignOut}
                className="p-1.5 rounded-lg text-[#71717A] hover:text-[#EF4444] hover:bg-[#191920] transition-colors cursor-pointer shrink-0"
                title="Sign out of ClariAI"
                aria-label="Sign out of ClariAI"
              >
                <LogOut className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </aside>
    </>
  );
};
