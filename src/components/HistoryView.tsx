import React, { useEffect, useMemo, useState } from 'react';
import {
  History,
  FileText,
  Trash2,
  Clock,
  ArrowRight,
  MessageSquare,
  Search,
  X,
  Inbox
} from 'lucide-react';
import { DocumentMetadata, ChatSession } from '../types/document';

interface HistoryViewProps {
  documents?: DocumentMetadata[];
  chatSessions?: ChatSession[];
  onOpenAnalysis: (docId: string) => void;
  onDeleteDocument: (docId: string) => void;
  onSelectChatSession?: (sessionId: string) => void;
  onDeleteChatSession?: (sessionId: string) => void;
  onClearAllHistory?: () => void;
  onStartNew: () => void;
  /** 'history' = full history (chats + docs). 'library' = documents-only view
   *  used on the dedicated Documents page (no chat history, no New Chat CTA). */
  mode?: 'history' | 'library';
}

type HistoryFilter = 'all' | 'chats' | 'documents';

/** "2m ago / 5h ago / 3d ago / Oct 28, 2026" — friendlier than raw dates. */
function formatRelativeTime(iso: string): string {
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) return '';
  const mins = Math.floor((Date.now() - t) / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(iso).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' });
}

function categoryBadgeClasses(category?: string): string {
  switch (category) {
    case 'Loan':
      return 'bg-[#7C3AED]/15 text-[#C4B5FD] border-[#7C3AED]/30';
    case 'Insurance':
      return 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30';
    default:
      return 'bg-[#20202A] text-[#A1A1AA] border-[#30303A]';
  }
}

/** Two-step delete: first click arms it (turns red "Sure?"), second click deletes. */
const ConfirmDeleteButton: React.FC<{
  armed: boolean;
  onArm: () => void;
  onConfirm: () => void;
  label: string;
  className?: string;
  children?: React.ReactNode;
}> = ({ armed, onArm, onConfirm, label, className = '', children }) => {
  if (armed) {
    return (
      <button
        type="button"
        onClick={onConfirm}
        className={`px-3 py-1.5 rounded-full bg-[#EF4444] hover:bg-[#DC2626] text-white text-xs font-bold transition-all cursor-pointer shadow-md shadow-red-900/30 flex items-center gap-1.5 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-rose-300 ${className}`}
        title="Click again to confirm permanent delete"
      >
        <Trash2 className="w-3.5 h-3.5" />
        <span>Sure?</span>
      </button>
    );
  }
  return (
    <button
      type="button"
      onClick={onArm}
      className={`p-1.5 rounded-lg text-[#71717A] hover:text-[#EF4444] hover:bg-[#EF4444]/10 transition-colors cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#7C3AED] ${className}`}
      title={`Delete ${label}`}
      aria-label={`Delete ${label}`}
    >
      {children ?? <Trash2 className="w-4 h-4" />}
    </button>
  );
};

export const HistoryView: React.FC<HistoryViewProps> = ({
  documents = [],
  chatSessions = [],
  onOpenAnalysis,
  onDeleteDocument,
  onSelectChatSession,
  onDeleteChatSession,
  onClearAllHistory,
  onStartNew,
  mode = 'history',
}) => {
  const isLibrary = mode === 'library';
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<HistoryFilter>('all');
  // Which delete target is armed: 'chat:<id>' | 'doc:<id>' | '__all__'
  const [armedDelete, setArmedDelete] = useState<string | null>(null);

  // Auto-disarm the confirm button so a forgotten arm is never left red.
  useEffect(() => {
    if (!armedDelete) return;
    const timer = setTimeout(() => setArmedDelete(null), 4000);
    return () => clearTimeout(timer);
  }, [armedDelete]);

  const q = query.trim().toLowerCase();
  const filteredChats = useMemo(
    () =>
      chatSessions.filter(
        (s) =>
          !q ||
          s.title.toLowerCase().includes(q) ||
          (s.messages[s.messages.length - 1]?.text || '').toLowerCase().includes(q)
      ),
    [chatSessions, q]
  );
  const filteredDocs = useMemo(
    () =>
      documents.filter((d) => !q || d.name.toLowerCase().includes(q) || d.category.toLowerCase().includes(q)),
    [documents, q]
  );

  const totalItems = chatSessions.length + documents.length;
  const showChats = !isLibrary && filter !== 'documents';
  const showDocs = filter !== 'chats';

  const lastActivity = useMemo(() => {
    const stamps = [
      ...chatSessions.map((s) => s.updatedAt),
      ...documents.map((d) => d.uploadedAt),
    ].filter(Boolean);
    if (stamps.length === 0) return null;
    return stamps.sort().slice(-1)[0];
  }, [chatSessions, documents]);

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-12 px-3 sm:px-4 pt-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#30303A] pb-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#7C3AED]/15 border border-[#7C3AED]/30 text-[#C4B5FD] text-xs font-semibold mb-2">
            {isLibrary ? <FileText className="w-3.5 h-3.5" /> : <History className="w-3.5 h-3.5" />}
            <span>{isLibrary ? 'Document Library' : 'Activity History'}</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#F5F5F7] tracking-tight">
            {isLibrary ? 'My Documents' : 'History & Recents'}
          </h1>
          <p className="text-xs sm:text-sm text-[#A1A1AA] mt-1">
            {isLibrary
              ? 'Browse, open and manage the agreements and policies you uploaded.'
              : 'Revisit previous conversations, resume discussions, or clear saved records.'}
          </p>
        </div>

        {!isLibrary && (
        <div className="flex items-center gap-2 self-start">
          {totalItems > 0 && onClearAllHistory && (
            armedDelete === '__all__' ? (
              <button
                type="button"
                onClick={() => {
                  setArmedDelete(null);
                  onClearAllHistory();
                }}
                className="px-3.5 py-2 rounded-full bg-[#EF4444] hover:bg-[#DC2626] text-white text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer shadow-md shadow-red-900/30"
                title="Click again to permanently delete EVERYTHING"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete everything?</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setArmedDelete('__all__')}
                className="px-3.5 py-2 rounded-full bg-[#EF4444]/10 hover:bg-[#EF4444]/20 text-[#EF4444] border border-[#EF4444]/30 text-xs font-semibold transition-colors flex items-center gap-1.5 cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-rose-400/70"
                title="Clear all chat history and saved documents"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Clear all</span>
              </button>
            )
          )}

          <button
            type="button"
            onClick={onStartNew}
            className="px-4 py-2 rounded-full bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-xs font-semibold transition-all shadow-md shadow-purple-900/30 cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#C4B5FD]"
          >
            + New Chat
          </button>
        </div>
        )}
      </div>

      {/* Stat summary cards (aligned with the dashboard design language) */}
      {totalItems > 0 && !isLibrary && (
        <div className="grid grid-cols-3 gap-2.5">
          <div className="bg-[#191920] border border-[#30303A] rounded-2xl p-3 flex items-center gap-2.5 shadow-xs">
            <div className="p-2 rounded-xl bg-[#7C3AED]/15 text-[#C4B5FD] border border-[#7C3AED]/30 shrink-0">
              <MessageSquare className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <p className="text-lg font-bold text-[#F5F5F7] leading-none">{chatSessions.length}</p>
              <p className="text-[10px] text-[#A1A1AA] mt-1">Conversations</p>
            </div>
          </div>
          <div className="bg-[#191920] border border-[#30303A] rounded-2xl p-3 flex items-center gap-2.5 shadow-xs">
            <div className="p-2 rounded-xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 shrink-0">
              <FileText className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <p className="text-lg font-bold text-[#F5F5F7] leading-none">{documents.length}</p>
              <p className="text-[10px] text-[#A1A1AA] mt-1">Documents</p>
            </div>
          </div>
          <div className="bg-[#191920] border border-[#30303A] rounded-2xl p-3 flex items-center gap-2.5 shadow-xs">
            <div className="p-2 rounded-xl bg-[#20202A] text-[#A1A1AA] border border-[#30303A] shrink-0">
              <Clock className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-bold text-[#F5F5F7] leading-none pt-0.5 truncate">
                {lastActivity ? formatRelativeTime(lastActivity) : '—'}
              </p>
              <p className="text-[10px] text-[#A1A1AA] mt-1.5">Last activity</p>
            </div>
          </div>
        </div>
      )}

      {/* Search + filter row */}
      {totalItems > 0 && (
        <div className="flex flex-col sm:flex-row sm:items-center gap-2">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[#71717A] pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={isLibrary ? 'Search documents…' : 'Search conversations and documents…'}
              aria-label="Search history"
              className="w-full bg-[#191920] border border-[#30303A] focus:border-[#7C3AED]/70 rounded-full pl-9 pr-8 py-2 text-xs text-[#F5F5F7] placeholder-[#71717A] focus:outline-hidden transition-colors"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-0.5 rounded-full text-[#71717A] hover:text-[#F5F5F7] hover:bg-[#20202A] transition-colors cursor-pointer"
                aria-label="Clear search"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {!isLibrary && (
          <div className="flex items-center gap-1.5 self-start sm:self-auto bg-[#191920] border border-[#30303A] rounded-full p-1">
            {(
              [
                { id: 'all' as const, label: 'All' },
                { id: 'chats' as const, label: 'Chats' },
                { id: 'documents' as const, label: 'Documents' },
              ]
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`px-3 py-1 rounded-full text-[11px] font-semibold transition-colors cursor-pointer ${
                  filter === tab.id
                    ? 'bg-[#7C3AED] text-white shadow-xs'
                    : 'text-[#A1A1AA] hover:text-[#F5F5F7] hover:bg-[#20202A]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
          )}
        </div>
      )}

      {/* Empty State */}
      {totalItems === 0 ? (
        <div className="bg-[#191920] rounded-3xl border border-[#30303A] p-12 text-center space-y-4 shadow-xl">
          <div className="w-12 h-12 rounded-2xl bg-[#20202A] text-[#C4B5FD] flex items-center justify-center mx-auto border border-[#30303A]">
            <Inbox className="w-6 h-6" />
          </div>
          <h3 className="text-base font-bold text-[#F5F5F7]">{isLibrary ? 'No Documents Yet' : 'No Saved History Yet'}</h3>
          <p className="text-xs text-[#A1A1AA] max-w-sm mx-auto leading-relaxed">
            {isLibrary
              ? 'Upload your first agreement or policy above to see it here. Analyzed documents are saved automatically.'
              : 'Start talking with ClariAI or attach a document. When you start a new conversation, your previous chats will be automatically saved here and in your Recents list.'}
          </p>
          <button
            type="button"
            onClick={onStartNew}
            className="px-5 py-2.5 rounded-full bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-xs font-bold transition-all cursor-pointer shadow-md shadow-purple-900/40 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#C4B5FD]"
          >
            Start a Conversation
          </button>
        </div>
      ) : (
        <div className="space-y-6">
          {/* No results notice */}
          {q && filteredChats.length === 0 && filteredDocs.length === 0 && (
            <div className="bg-[#191920] rounded-2xl border border-[#30303A] p-8 text-center shadow-sm">
              <p className="text-sm font-semibold text-[#F5F5F7]">No results for "{query}"</p>
              <p className="text-xs text-[#A1A1AA] mt-1">Try a different word or clear the search.</p>
            </div>
          )}

          {/* Chat Sessions Section */}
          {showChats && filteredChats.length > 0 && (
            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs font-semibold text-[#A1A1AA] px-1">
                <span>Conversations ({filteredChats.length})</span>
              </div>

              <div className="space-y-2.5">
                {filteredChats.map((session) => {
                  const lastMessage = session.messages[session.messages.length - 1];
                  const hasDoc = Boolean(session.activeDocument);

                  return (
                    <div
                      key={session.id}
                      className="bg-[#191920] rounded-2xl border border-[#30303A] hover:border-[#7C3AED]/50 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 transition-all shadow-sm"
                    >
                      <div className="flex items-start sm:items-center gap-3.5 min-w-0">
                        <div
                          className={`p-2.5 rounded-xl shrink-0 ${
                            hasDoc
                              ? 'bg-[#7C3AED]/15 text-[#C4B5FD] border border-[#7C3AED]/30'
                              : 'bg-[#20202A] text-[#A1A1AA] border border-[#30303A]'
                          }`}
                        >
                          {hasDoc ? <FileText className="w-5 h-5" /> : <MessageSquare className="w-5 h-5" />}
                        </div>

                        <div className="min-w-0">
                          <div className="flex items-center gap-2 mb-1 flex-wrap">
                            <h3 className="font-bold text-[#F5F5F7] text-sm sm:text-base truncate max-w-xs sm:max-w-md">
                              {session.title}
                            </h3>

                            {hasDoc && (
                              <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-[#7C3AED]/20 text-[#C4B5FD] border border-[#7C3AED]/30">
                                {session.activeDocument?.category || 'Document'}
                              </span>
                            )}
                          </div>

                          <div className="flex items-center gap-3 text-[11px] text-[#71717A] mb-1">
                            <span className="flex items-center gap-1">
                              <Clock className="w-3 h-3 text-[#71717A]" />
                              {formatRelativeTime(session.updatedAt)}
                            </span>
                            <span>·</span>
                            <span>{session.messages.length} message(s)</span>
                          </div>

                          {lastMessage && (
                            <p className="text-xs text-[#A1A1AA] line-clamp-1 italic">
                              "{lastMessage.text.slice(0, 100)}"
                            </p>
                          )}
                        </div>
                      </div>

                      {/* Actions */}
                      <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
                        <button
                          type="button"
                          onClick={() => onSelectChatSession?.(session.id)}
                          className="px-4 py-1.5 rounded-full bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-xs font-semibold transition-all flex items-center gap-1.5 cursor-pointer shadow-xs focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#C4B5FD]"
                        >
                          <span>Resume Chat</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>

                        {onDeleteChatSession && (
                          <ConfirmDeleteButton
                            armed={armedDelete === `chat:${session.id}`}
                            onArm={() => setArmedDelete(`chat:${session.id}`)}
                            onConfirm={() => {
                              setArmedDelete(null);
                              onDeleteChatSession(session.id);
                            }}
                            label="this chat"
                          />
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Uploaded Documents Section */}
          {showDocs && filteredDocs.length > 0 && (
            <div className={`space-y-3 ${showChats && filteredChats.length > 0 ? 'pt-4 border-t border-[#30303A]' : ''}`}>
              <div className="flex items-center justify-between text-xs font-semibold text-[#A1A1AA] px-1">
                <span>Uploaded Documents ({filteredDocs.length})</span>
              </div>

              <div className="space-y-2.5">
                {filteredDocs.map((doc) => (
                  <div
                    key={doc.id}
                    className="bg-[#191920] rounded-2xl border border-[#30303A] p-4 flex items-center justify-between gap-3 text-xs shadow-sm hover:border-[#7C3AED]/40 transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`p-2 rounded-xl border shrink-0 ${categoryBadgeClasses(doc.category)}`}
                      >
                        <FileText className="w-4 h-4" />
                      </div>
                      <div className="truncate">
                        <span className="font-semibold text-[#F5F5F7] block truncate">{doc.name}</span>
                        <span className="text-[11px] text-[#A1A1AA]">
                          {doc.category} · {doc.pageCount} pages · {formatRelativeTime(doc.uploadedAt)}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => onOpenAnalysis(doc.id)}
                        className="px-3.5 py-1.5 rounded-full bg-[#20202A] hover:bg-[#242430] border border-[#30303A] text-[#F5F5F7] text-xs font-semibold cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#7C3AED]"
                      >
                        Open
                      </button>
                      <ConfirmDeleteButton
                        armed={armedDelete === `doc:${doc.id}`}
                        onArm={() => setArmedDelete(`doc:${doc.id}`)}
                        onConfirm={() => {
                          setArmedDelete(null);
                          onDeleteDocument(doc.id);
                        }}
                        label="this document"
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
