import React, { useState, useRef, useEffect } from 'react';
import {
  Plus,
  ArrowUp,
  Square,
  Sparkles,
  Brain,
  X,
  FileText,
  Upload,
  ExternalLink,
  Copy,
  Check,
  ThumbsUp,
  ThumbsDown,
  Paperclip,
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  LayoutDashboard,
  RotateCcw,
  Loader2,
  ShieldCheck,
  Building2,
  ShieldAlert,
  FolderOpen
} from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { DocumentCategory, DocumentMetadata, Language, ChatMessage } from '../types/document';
import { streamChatMessageAPI, sendChatMessageAPI } from '../services/api';
import { ClariAIEmblem } from './ClariAILogo';

interface NewAnalysisChatViewProps {
  sessionId?: string;
  initialMessages?: ChatMessage[];
  onDocumentReady: (doc: DocumentMetadata) => void;
  language: Language;
  onOpenViewer: (doc: DocumentMetadata) => void;
  activeDocument?: DocumentMetadata | null;
  onClearActiveDocument?: () => void;
  onSessionUpdated?: (sessionId: string, messages: ChatMessage[], activeDoc?: DocumentMetadata | null) => void;
  onNavigateView?: (view: string) => void;
  recentDocuments?: DocumentMetadata[];
}

/**
 * Short, friendly greeting name: "Sribarath" → "Sri", "Christopher" → "Chri".
 * Names of 7 characters or fewer are used as-is; longer names are shortened to
 * the opening consonant cluster + first vowel (a natural nickname), falling
 * back to a 6-character cut when no clean syllable exists.
 */
function toGreetingShortName(raw: string | null | undefined): string {
  const first = (raw || '').trim().split(/\s+/)[0] || 'Sri';
  const cleaned = first.replace(/[._-]+$/, '');
  if (!cleaned) return 'Sri';
  const name = cleaned.charAt(0).toUpperCase() + cleaned.slice(1).toLowerCase();
  if (name.length <= 7) return name;
  const syllable = name.match(/^[^aeiouAEIOU]*[aeiouAEIOU]/);
  if (syllable && syllable[0].length >= 3 && name.length - syllable[0].length >= 3) {
    return syllable[0];
  }
  return name.slice(0, 6);
}

export const NewAnalysisChatView: React.FC<NewAnalysisChatViewProps> = ({  sessionId = 'current',
  initialMessages = [],
  onDocumentReady,
  language,
  onOpenViewer,
  activeDocument = null,
  onClearActiveDocument,
  onSessionUpdated,
  onNavigateView,
  recentDocuments = [],
}) => {
  const [messages, setMessages] = useState<ChatMessage[]>(initialMessages);
  const [inputText, setInputText] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<DocumentCategory>('Loan');

  const userGreetingName = (() => {
    try {
      const stored = localStorage.getItem('clari_ai_auth_user');
      if (stored) {
        const u = JSON.parse(stored);
        if (u.displayName) return toGreetingShortName(u.displayName);
        if (u.email) return toGreetingShortName(u.email.split('@')[0]);
      }
    } catch (e) {}
    return toGreetingShortName('Sribarath');
  })();

  // Synchronize with initialMessages only when session ID changes
  const prevSessionIdRef = useRef(sessionId);
  useEffect(() => {
    if (prevSessionIdRef.current !== sessionId) {
      prevSessionIdRef.current = sessionId;
      setMessages(initialMessages);
    }
  }, [sessionId, initialMessages]);

  // Currently attached document in chat
  const [attachedFile, setAttachedFile] = useState<{
    file?: File;
    name: string;
    type: string;
    size: number;
    base64?: string;
    text: string;
    pageCount: number;
    id?: string;
    category: DocumentCategory;
  } | null>(null);

  const [isLoading, setIsLoading] = useState(false);
  const [showAttachMenu, setShowAttachMenu] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [copiedCodeIndex, setCopiedCodeIndex] = useState<string | null>(null);
  const [likedMap, setLikedMap] = useState<Record<string, boolean>>({});
  // Non-blocking notice for rejected/unsupported files shown above the composer.
  const [fileNotice, setFileNotice] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  const handleStopGeneration = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    setIsLoading(false);
  };

  const prevMessageCountRef = useRef(0);
  useEffect(() => {
    const isNewMessage = messages.length !== prevMessageCountRef.current;
    prevMessageCountRef.current = messages.length;
    // Smooth scroll reads nicely for a new bubble or the final settle, but
    // during token streaming each smooth animation is interrupted ~16ms later,
    // causing noticeable lag/jank — scroll instantly while text grows.
    messagesEndRef.current?.scrollIntoView({
      behavior: isLoading && !isNewMessage ? 'auto' : 'smooth',
    });
  }, [messages, isLoading]);

  // Adjust textarea height dynamically
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 180)}px`;
    }
  }, [inputText]);

  const handleFileProcess = (file: File) => {
    setShowAttachMenu(false);
    let category: DocumentCategory = 'General Document';
    const lower = file.name.toLowerCase();
    if (lower.includes('loan') || lower.includes('mortgage') || lower.includes('emi') || lower.includes('credit')) {
      category = 'Loan';
    } else if (lower.includes('insurance') || lower.includes('policy') || lower.includes('health') || lower.includes('mediclaim')) {
      category = 'Insurance';
    }
    setSelectedCategory(category);

    // Guard rails: reject files we cannot meaningfully parse so users never
    // get binary garbage sent to the AI.
    // - .doc/.docx/.xlsx/.pptx are ZIP/binary containers: reading them as text
    //   produces unreadable characters and the AI cannot extract real terms.
    // - Desktop Word/Excel files should be exported to PDF or TXT first.
    if (/\.(docx?|xlsx?|pptx?)$/i.test(lower)) {
      setFileNotice(
        `"${file.name}" is a Word/Excel/PowerPoint file. Please export it as PDF or TXT and attach that instead — ClariAI cannot directly read this format's contents.`
      );
      return;
    }
    if (file.size > 15 * 1024 * 1024) {
      setFileNotice(
        `"${file.name}" is ${(file.size / (1024 * 1024)).toFixed(1)} MB. Files over 15 MB are too large — please upload a smaller file or paste the relevant text.`
      );
      return;
    }
    setFileNotice(null);

    if (file.type.startsWith('image/') || lower.endsWith('.pdf')) {
      const reader = new FileReader();
      reader.onload = () => {
        const result = reader.result as string;
        const base64Data = result.split(',')[1] || '';
        const estimatedPages = lower.endsWith('.pdf') ? Math.max(1, Math.round(file.size / 60000)) : 1;
        setAttachedFile({
          file,
          name: file.name,
          type: file.type || (lower.endsWith('.pdf') ? 'application/pdf' : 'image/jpeg'),
          size: file.size,
          base64: base64Data,
          text: `Uploaded File: ${file.name}`,
          pageCount: estimatedPages,
          category,
        });
      };
      reader.onerror = () => {
        setFileNotice(`Could not read "${file.name}". Please try another file or copy.`);
      };
      reader.readAsDataURL(file);
    } else {
      const reader = new FileReader();
      reader.onload = () => {
        const text = (reader.result as string) || '';
        if (!text.trim()) {
          setFileNotice(`"${file.name}" appears to be empty.`);
          return;
        }
        const estimatedPages = Math.max(1, Math.ceil(text.length / 2500));
        setAttachedFile({
          file,
          name: file.name,
          type: file.type || 'text/plain',
          size: file.size,
          text,
          pageCount: estimatedPages,
          category,
        });
      };
      reader.onerror = () => {
        setFileNotice(`Could not read "${file.name}". Please try another file.`);
      };
      reader.readAsText(file);
    }
  };

  const handleSendMessage = async (customPrompt?: string) => {
    // Prevent accidental duplicate submissions
    if (isLoading) return;

    const textToSend = (customPrompt || inputText).trim();
    if (!textToSend && !attachedFile) return;

    const userMessageText = textToSend || (attachedFile ? `Please summarize and explain this ${attachedFile.category} document: "${attachedFile.name}" in simple English.` : '');

    const isCommonConvo = [
      'hi', 'hello', 'hey', 'how are you', 'how are you?', 'who are you', 'who are you?',
      'good morning', 'good evening', 'good afternoon', 'what can you do', 'what can you do?',
      'help', 'thanks', 'thank you', 'bye', 'goodbye'
    ].includes(userMessageText.toLowerCase().replace(/[^a-z0-9? ]/g, '').trim());

    // The document context attached specifically for this query (if any)
    const activeDocPayload = attachedFile
      ? {
          id: attachedFile.id || 'doc-' + Date.now(),
          name: attachedFile.name,
          category: selectedCategory,
          fileType: attachedFile.type,
          fileSize: attachedFile.size,
          pageCount: attachedFile.pageCount,
          uploadedAt: new Date().toISOString(),
          status: 'ready' as const,
          rawText: attachedFile.text,
          fileBase64: attachedFile.base64,
          mimeType: attachedFile.type,
        }
      : (!isCommonConvo ? activeDocument || null : null);

    const userMsgId = 'msg-' + Date.now();
    const userMessage: ChatMessage = {
      id: userMsgId,
      role: 'user',
      text: userMessageText,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      documentAttachment: attachedFile
        ? {
            name: attachedFile.name,
            category: selectedCategory,
            pageCount: attachedFile.pageCount,
            id: activeDocPayload?.id || 'doc',
          }
        : undefined,
    };

    const updatedWithUser = [...messages, userMessage];
    setMessages(updatedWithUser);
    setInputText('');
    if (attachedFile) {
      setAttachedFile(null);
    }
    setIsLoading(true);

    // Save chat to session in background asynchronously without blocking AI response
    setTimeout(() => {
      onSessionUpdated?.(sessionId, updatedWithUser, activeDocPayload);
    }, 0);

    // If a document was attached, register it in the application's document library
    if (attachedFile && activeDocPayload) {
      setTimeout(() => {
        onDocumentReady(activeDocPayload);
      }, 0);
    }

    const assistantMsgId = 'clariai-msg-' + (Date.now() + 1);
    const initialAssistantMessage: ChatMessage = {
      id: assistantMsgId,
      role: 'assistant',
      text: '',
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      documentAttachment: activeDocPayload
        ? {
            name: activeDocPayload.name,
            category: activeDocPayload.category,
            pageCount: activeDocPayload.pageCount,
            id: activeDocPayload.id,
          }
        : undefined,
    };

    setMessages([...updatedWithUser, initialAssistantMessage]);

    // Setup cancellation controller
    const controller = new AbortController();
    abortControllerRef.current = controller;

    let accumulatedText = '';
    // Batch streaming chunks into one state update per animation frame.
    // ReactMarkdown re-parses the whole accumulated text on every update, so
    // flushing at frame cadence (instead of per token) keeps long replies
    // rendering smoothly — tokens are never delayed more than ~16ms.
    let rafId: number | null = null;
    const flushPendingText = () => {
      rafId = null;
      setMessages((prev) =>
        prev.map((m) => (m.id === assistantMsgId ? { ...m, text: accumulatedText } : m))
      );
    };
    const cancelPendingFlush = () => {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
    };

    try {
      // Use streaming for real-time progressive typing response
      await streamChatMessageAPI(
        {
          message: userMessageText,
          documentId: activeDocPayload?.id,
          documentText: activeDocPayload?.rawText,
          fileBase64: activeDocPayload?.fileBase64,
          mimeType: activeDocPayload?.mimeType,
          fileName: activeDocPayload?.name,
          history: messages,
          language,
          useSearch: false,
        },
        (chunkText) => {
          accumulatedText += chunkText;
          if (rafId === null) {
            rafId = requestAnimationFrame(flushPendingText);
          }
        },
        controller.signal
      );

      // If stream completed without delivering any text, trigger fallback
      if (!controller.signal.aborted && !accumulatedText.trim()) {
        throw new Error('Streaming produced empty output');
      }
    } catch (streamError: any) {
      cancelPendingFlush();
      if (controller.signal.aborted || streamError?.name === 'AbortError') {
        // User pressed Stop — gracefully preserve already generated text
        return;
      }
      console.warn('Streaming error, falling back to standard chat API:', streamError);
      try {
        const fallbackRes = await sendChatMessageAPI({
          message: userMessageText,
          documentId: activeDocPayload?.id,
          documentText: activeDocPayload?.rawText,
          fileBase64: activeDocPayload?.fileBase64,
          mimeType: activeDocPayload?.mimeType,
          fileName: activeDocPayload?.name,
          history: messages,
          language,
          useSearch: false,
        });

        accumulatedText = fallbackRes.answer || "No response was generated. Please try rephrasing your question.";
        setMessages((prev) =>
          prev.map((m) => (m.id === assistantMsgId ? { ...m, text: accumulatedText } : m))
        );
      } catch (err: any) {
        if (!controller.signal.aborted) {
          const errDetail = err?.message || streamError?.message || 'Unable to connect to ClariAI AI service.';
          const fallbackErrorText =
            accumulatedText ||
            `⚠️ **Could not get an AI response:** ${errDetail}`;
          accumulatedText = fallbackErrorText;
          setMessages((prev) =>
            prev.map((m) =>
              m.id === assistantMsgId
                ? {
                    ...m,
                    text: fallbackErrorText,
                  }
                : m
            )
          );
        }
      }
    } finally {
      cancelPendingFlush();
      setIsLoading(false);
      abortControllerRef.current = null;
      // Ensure the message has text and never remains blank or stuck on typing indicator
      const guaranteedText = accumulatedText.trim() || "⚠️ No response was received from ClariAI. Please try again.";
      setMessages((prev) =>
        prev.map((m) => (m.id === assistantMsgId ? { ...m, text: guaranteedText } : m))
      );
      setTimeout(() => {
        setMessages((currentList) => {
          // Fire onSessionUpdated outside React render cycle
          setTimeout(() => {
            onSessionUpdated?.(sessionId, currentList, activeDocPayload);
          }, 0);
          return currentList;
        });
      }, 0);
    }
  };

  const handleCopyText = (id: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleCopyCode = (index: string, code: string) => {
    navigator.clipboard.writeText(code);
    setCopiedCodeIndex(index);
    setTimeout(() => setCopiedCodeIndex(null), 2000);
  };

  const handleClearConversation = () => {
    setMessages([]);
    setAttachedFile(null);
    setTimeout(() => {
      onClearActiveDocument?.();
      onSessionUpdated?.(sessionId, [], null);
    }, 0);
  };

  const renderInputCapsule = (isCentered: boolean = false) => (
    <div className={`relative w-full ${isCentered ? 'max-w-2xl mx-auto' : ''}`}>
      {/* File rejection notice */}
      {fileNotice && (
        <div
          role="alert"
          className="mb-2.5 flex items-start justify-between gap-3 rounded-xl border border-amber-600/40 bg-amber-950/40 px-3.5 py-2 text-xs text-amber-200 animate-in fade-in duration-150"
        >
          <span className="break-words">{fileNotice}</span>
          <button
            type="button"
            onClick={() => setFileNotice(null)}
            aria-label="Dismiss notice"
            className="shrink-0 rounded-md p-0.5 text-amber-300 hover:bg-amber-900/40 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Attached File Chip */}
      {attachedFile && (
        <div className="mb-2.5 bg-[#191920] border border-[#7C3AED]/50 rounded-2xl p-2.5 sm:p-3 flex items-center justify-between gap-3 text-xs shadow-xl animate-in fade-in duration-150">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="p-2 rounded-xl bg-[#7C3AED]/20 text-[#C4B5FD]">
              <FileText className="w-4 h-4" />
            </div>
            <div className="truncate">
              <div className="flex items-center gap-1.5">
                <span className="font-semibold text-[#F5F5F7] truncate block">
                  {attachedFile.name}
                </span>
                <span className="text-[10px] text-[#10B981] font-mono bg-[#10B981]/15 px-1.5 py-0.5 rounded-sm">
                  ATTACHED
                </span>
              </div>
              <span className="text-[11px] text-[#A1A1AA]">
                {(attachedFile.size / 1024).toFixed(1)} KB · ~{attachedFile.pageCount} page(s)
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value as any)}
              className="bg-[#14141B] border border-[#30303A] text-[#F5F5F7] text-xs rounded-lg px-2.5 py-1 focus:outline-hidden focus:border-[#7C3AED]"
            >
              <option value="Loan">Loan</option>
              <option value="Insurance">Insurance</option>
              <option value="General Document">General Document</option>
            </select>

            <button
              type="button"
              onClick={() => setAttachedFile(null)}
              className="p-1 text-[#A1A1AA] hover:text-[#EF4444] rounded-md cursor-pointer transition-colors"
              title="Remove attached document"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Attachment Dropdown Popup Menu */}
      {showAttachMenu && (
        <div
          role="menu"
          aria-label="Attach document options"
          className={`absolute ${isCentered ? 'bottom-16 left-0' : 'bottom-16 left-2'} z-50 bg-[#191920] border border-[#30303A] rounded-2xl p-3 shadow-2xl space-y-2 w-80 text-xs animate-in fade-in duration-150 text-left`}
        >
          <div className="flex items-center justify-between pb-1.5 border-b border-[#30303A] text-[#A1A1AA] font-semibold text-[11px]">
            <span>Attach Document to Chat</span>
            <button
              type="button"
              onClick={() => setShowAttachMenu(false)}
              aria-label="Close attachment menu"
              className="text-[#71717A] hover:text-[#F5F5F7] cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              setShowAttachMenu(false);
              fileInputRef.current?.click();
            }}
            className="w-full flex items-center gap-2.5 p-2 rounded-xl hover:bg-[#20202A] text-[#F5F5F7] text-left transition-colors cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#7C3AED]"
          >
            <Upload className="w-4 h-4 text-[#C4B5FD] shrink-0" />
            <div>
              <span className="font-semibold block">Upload Document from Device</span>
              <span className="text-[10px] text-[#A1A1AA]">PDF, TXT, Scanned Images</span>
            </div>
          </button>

          {recentDocuments.length > 0 && (
            <>
              <div className="pt-1 border-t border-[#30303A] text-[10px] font-semibold text-[#71717A] uppercase tracking-wider px-1">
                Recent Uploaded Documents:
              </div>

              {recentDocuments.slice(0, 3).map((docItem) => (
                <button
                  key={docItem.id}
                  type="button"
                  onClick={() => {
                    setShowAttachMenu(false);
                    setSelectedCategory(docItem.category);
                    setAttachedFile({
                      name: docItem.name,
                      type: docItem.fileType,
                      size: docItem.fileSize,
                      text: docItem.rawText,
                      base64: docItem.fileBase64,
                      pageCount: docItem.pageCount,
                      id: docItem.id,
                      category: docItem.category,
                    });
                  }}
                  className="w-full flex items-center justify-between p-2 rounded-xl hover:bg-[#20202A] text-[#A1A1AA] hover:text-[#F5F5F7] text-left transition-colors truncate cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#7C3AED]"
                >
                  <div className="truncate pr-2">
                    <span className="font-medium text-xs truncate block text-[#F5F5F7]">{docItem.name}</span>
                    <span className="text-[10px] text-[#71717A]">{docItem.category}</span>
                  </div>
                  <span className="text-[10px] text-[#C4B5FD] shrink-0 font-medium">Attach</span>
                </button>
              ))}
            </>
          )}
        </div>
      )}

      {/* The Capsule Chat Input Bar */}
      <div className="relative bg-[#191920] rounded-full border border-[#30303A] pl-3 pr-2 py-1.5 shadow-xl flex items-center gap-2 focus-within:border-[#7C3AED]/70 transition-colors">
        {/* Sparkle icon matching Screen 1 visual reference */}
        <div className="pl-1 text-[#C4B5FD] shrink-0 flex items-center justify-center">
          <Sparkles className="w-4 h-4 text-[#C4B5FD]" />
        </div>

        {/* Paperclip / Attach Button */}
        <button
          type="button"
          onClick={() => setShowAttachMenu(!showAttachMenu)}
          aria-label={showAttachMenu ? 'Close document attachment menu' : 'Attach a document'}
          aria-expanded={showAttachMenu}
          className={`w-7 h-7 rounded-full flex items-center justify-center transition-colors shrink-0 cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#7C3AED] ${
            attachedFile
              ? 'bg-[#7C3AED] text-white'
              : 'bg-[#20202A] hover:bg-[#242430] text-[#A1A1AA] hover:text-[#F5F5F7]'
          }`}
          title="Attach a document (PDF, TXT, or image)"
        >
          {attachedFile ? <Check className="w-3.5 h-3.5" /> : <Paperclip className="w-3.5 h-3.5" />}
        </button>

        {/* Textarea Input */}
        <textarea
          ref={textareaRef}
          rows={1}
          aria-label="Message ClariAI"
          placeholder={
            attachedFile
              ? `Ask questions about "${attachedFile.name}"...`
              : 'Ask anything...'
          }
          value={inputText}
          onChange={(e) => setInputText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              handleSendMessage();
            }
          }}
          className="flex-1 bg-transparent text-sm text-[#F5F5F7] placeholder-[#71717A] focus:outline-hidden px-1.5 resize-none py-1.5 max-h-36 overflow-y-auto leading-relaxed"
        />

        {/* Send or Stop Button (Circular purple with ArrowUpRight matching Screen 1) */}
        {isLoading ? (
          <button
            type="button"
            onClick={handleStopGeneration}
            className="w-8 h-8 rounded-full bg-[#20202A] hover:bg-[#242430] text-[#F5F5F7] flex items-center justify-center shadow-md transition-all cursor-pointer shrink-0 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#7C3AED]"
            aria-label="Stop generating the response"
            title="Stop Generation"
          >
            <Square className="w-3.5 h-3.5 fill-current" />
          </button>
        ) : (
          <button
            type="button"
            onClick={() => handleSendMessage()}
            disabled={!inputText.trim() && !attachedFile}
            className="w-8 h-8 rounded-full bg-[#7C3AED] hover:bg-[#6D28D9] disabled:opacity-40 disabled:cursor-not-allowed text-white flex items-center justify-center shadow-md shadow-purple-900/40 transition-all cursor-pointer shrink-0 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#C4B5FD]"
            aria-label="Send message"
            title="Send message"
          >
            <ArrowUpRight className="w-4 h-4 stroke-[2.5]" />
          </button>
        )}
      </div>
    </div>
  );

  return (
    <div className={`${messages.length === 0 ? 'max-w-5xl' : 'max-w-3xl'} mx-auto flex flex-col justify-between h-[calc(100vh-65px)] pb-3 px-3 sm:px-6 overflow-hidden`}>
      {/* Hidden File Input for Manual Attachment */}
      <input
        type="file"
        ref={fileInputRef}
        onChange={(e) => {
          if (e.target.files && e.target.files[0]) {
            handleFileProcess(e.target.files[0]);
            e.target.value = '';
          }
        }}
        accept=".pdf,.txt,image/*"
        className="hidden"
      />

      {/* Main Conversation Stream */}
      <div className="flex-1 space-y-4 pt-2 pb-4 overflow-y-auto">
        {messages.length === 0 ? (
          /* Empty State: Professional Compact One-Screen Dashboard */
          <div className="flex flex-col justify-center h-full py-1 sm:py-2 space-y-3 sm:space-y-4 animate-in fade-in duration-200">
            {/* 1. Hero Greetings — left aligned group like the dashboard design */}
            <div className="w-full max-w-2xl mx-auto space-y-4">
              <div className="text-left space-y-1">
                <h1 className="text-2xl sm:text-3xl font-extrabold text-[#F5F5F7] tracking-tight flex items-center gap-2">
                  <span>Hello, {userGreetingName}</span>
                  <span className="inline-block hover:rotate-12 transition-transform cursor-default">👋</span>
                </h1>
                <h2 className="text-base sm:text-lg font-bold text-[#F5F5F7] tracking-tight">
                  Understand Before You Agree.
                </h2>
                <p className="text-xs text-[#A1A1AA]">
                  Your AI assistant for agreement analysis, loan insights and more.
                </p>
              </div>

            {/* 2. Search Pill — same left edge as the greeting */}
            <div>
              {renderInputCapsule(true)}
            </div>

            {/* 3. Quick Action Chips — left aligned under the search pill */}
            <div className="flex flex-wrap items-center gap-2">
              {[
                { label: 'Explain T&C', prompt: 'Explain the key terms and conditions of my agreement and any hidden clauses.' },
                { label: 'Summarize Document', prompt: 'Please summarize this document in plain English, highlighting important obligations.' },
                { label: 'Loan Details', prompt: 'What are the key loan details, interest rate, tenure, and hidden charges to watch for?' },
                { label: 'Insurance Terms', prompt: 'Explain the insurance coverage terms, waiting periods, and common exclusion clauses.' },
              ].map((chip, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => handleSendMessage(chip.prompt)}
                  className="px-3.5 py-1.5 rounded-full bg-[#191920] hover:bg-[#20202A] border border-[#30303A] text-xs font-medium text-[#A1A1AA] hover:text-[#F5F5F7] transition-all cursor-pointer shadow-xs hover:border-[#7C3AED]/50"
                >
                  {chip.label}
                </button>
              ))}
            </div>

          {/* (Shortcut cards removed to match the homepage design) */}

            </div>
          </div>
        ) : (
          /* Active Conversation Thread */
          <div className="space-y-6" role="log" aria-label="Chat conversation with ClariAI">
            {/* Clear Chat bar */}
            <div className="flex justify-end pr-1">
              <button
                type="button"
                onClick={handleClearConversation}
                className="inline-flex items-center gap-1.5 text-[11px] text-[#71717A] hover:text-[#F5F5F7] px-2.5 py-1 rounded-lg hover:bg-[#191920] transition-colors cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#7C3AED]"
                title="Reset conversation"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Clear chat</span>
              </button>
            </div>

            {messages.map((msg, msgIndex) => {
              const isUser = msg.role === 'user';
              const isLiked = likedMap[msg.id];

              return (
                <div
                  key={msg.id}
                  className={`flex gap-3 text-sm leading-relaxed ${
                    isUser ? 'justify-end' : 'justify-start'
                  }`}
                >
                  {!isUser && (
                    <ClariAIEmblem
                      size={26}
                      idSuffix={`msg-${msg.id}`}
                      className="mt-0.5 shrink-0"
                    />
                  )}

                  <div
                    className={`max-w-[85%] rounded-2xl p-4 sm:p-5 shadow-xs space-y-3 clariai-msg-in ${
                      isUser
                        ? 'bg-[#7C3AED] text-white rounded-tr-xs'
                        : 'bg-[#191920] border border-[#30303A] text-[#F5F5F7] rounded-tl-xs'
                    }`}
                  >
                    {/* Attached Document Pill (ONLY if this message explicitly included a document) */}
                    {msg.documentAttachment && (
                      <div className="p-2.5 rounded-xl bg-[#14141B] border border-[#30303A] flex items-center justify-between gap-3 text-xs">
                        <div className="flex items-center gap-2 min-w-0">
                          <FileText className="w-4 h-4 text-[#C4B5FD] shrink-0" />
                          <span className="font-semibold text-[#F5F5F7] truncate">
                            {msg.documentAttachment.name}
                          </span>
                          <span className="text-[10px] bg-[#20202A] px-1.5 py-0.5 rounded-sm text-[#A1A1AA] uppercase font-mono shrink-0">
                            {msg.documentAttachment.category}
                          </span>
                        </div>

                        {/* Button to open Full Analysis Dashboard & Split Document Reader */}
                        {!isUser && (
                          <button
                            type="button"
                            onClick={() => {
                              const found =
                                recentDocuments.find(
                                  (d) => d.id === msg.documentAttachment?.id || d.name === msg.documentAttachment?.name
                                ) || activeDocument;
                              if (found) onOpenViewer(found);
                            }}
                            className="px-2.5 py-1 rounded-lg bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-[11px] font-semibold flex items-center gap-1 transition-colors shrink-0 shadow-xs cursor-pointer"
                          >
                            <LayoutDashboard className="w-3 h-3" />
                            <span>Open Full Reader & Analysis</span>
                          </button>
                        )}
                      </div>
                    )}

                    {/* Message Body with Rich Markdown */}
                    <div
                      className={`leading-relaxed text-sm overflow-hidden break-words ${
                        !isUser &&
                        msg.text &&
                        isLoading &&
                        msg.id === messages[messages.length - 1]?.id
                          ? 'clariai-streaming'
                          : ''
                      }`}
                    >
                      {isUser ? (
                        <div className="whitespace-pre-wrap">{msg.text}</div>
                      ) : msg.text ? (
                        <ReactMarkdown
                          remarkPlugins={[remarkGfm]}
                          components={{
                            h1: ({ children }) => (
                              <h1 className="text-base sm:text-lg font-bold text-[#F5F5F7] mt-3 mb-1.5 pb-1 border-b border-[#30303A]">
                                {children}
                              </h1>
                            ),
                            h2: ({ children }) => (
                              <h2 className="text-sm sm:text-base font-bold text-[#C4B5FD] mt-2.5 mb-1">
                                {children}
                              </h2>
                            ),
                            h3: ({ children }) => (
                              <h3 className="text-xs sm:text-sm font-semibold text-[#F5F5F7] mt-2 mb-0.5">
                                {children}
                              </h3>
                            ),
                            p: ({ children }) => (
                              <p className="mb-2 last:mb-0 text-[#F5F5F7] leading-relaxed text-sm">
                                {children}
                              </p>
                            ),
                            ul: ({ children }) => (
                              <ul className="list-disc list-inside space-y-1 mb-2 text-[#A1A1AA] text-sm">
                                {children}
                              </ul>
                            ),
                            ol: ({ children }) => (
                              <ol className="list-decimal list-inside space-y-1 mb-2 text-[#A1A1AA] text-sm">
                                {children}
                              </ol>
                            ),
                            li: ({ children }) => (
                              <li className="leading-relaxed">{children}</li>
                            ),
                            strong: ({ children }) => (
                              <strong className="font-bold text-white">{children}</strong>
                            ),
                            blockquote: ({ children }) => (
                              <blockquote className="border-l-2 border-[#7C3AED] bg-[#14141B]/60 pl-3 py-1 my-2 text-[#A1A1AA] italic rounded-r-lg">
                                {children}
                              </blockquote>
                            ),
                            table: ({ children }) => (
                              <div className="overflow-x-auto my-3 rounded-xl border border-[#30303A]">
                                <table className="min-w-full divide-y divide-[#30303A] text-xs text-left">
                                  {children}
                                </table>
                              </div>
                            ),
                            thead: ({ children }) => (
                              <thead className="bg-[#14141B] text-[#F5F5F7] font-semibold">
                                {children}
                              </thead>
                            ),
                            th: ({ children }) => (
                              <th className="px-3 py-2 text-[#F5F5F7]">{children}</th>
                            ),
                            td: ({ children }) => (
                              <td className="px-3 py-2 border-t border-[#30303A] text-[#A1A1AA]">
                                {children}
                              </td>
                            ),
                            code: ({ className, children, ...props }) => {
                              const match = /language-(\w+)/.exec(className || '');
                              const codeString = String(children).replace(/\n$/, '');
                              const isInline = !match && !String(children).includes('\n');

                              if (isInline) {
                                return (
                                  <code
                                    className="px-1.5 py-0.5 rounded-md bg-[#14141B] text-[#C4B5FD] font-mono text-xs border border-[#30303A]"
                                    {...props}
                                  >
                                    {children}
                                  </code>
                                );
                              }

                              const codeId = `${msgIndex}-${codeString.slice(0, 10)}`;
                              return (
                                <div className="my-3 rounded-xl overflow-hidden border border-[#30303A] bg-[#111116]">
                                  <div className="flex items-center justify-between px-3 py-1.5 bg-[#14141B] text-xs text-[#A1A1AA] border-b border-[#30303A]">
                                    <span className="font-mono text-[11px] text-[#A1A1AA]">
                                      {match ? match[1] : 'code'}
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() => handleCopyCode(codeId, codeString)}
                                      className="flex items-center gap-1 text-[11px] hover:text-[#F5F5F7] hover:bg-[#20202A] px-2 py-0.5 rounded-md transition-colors cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#7C3AED]"
                                    >
                                      {copiedCodeIndex === codeId ? (
                                        <>
                                          <Check className="w-3 h-3 text-[#10B981]" />
                                          <span className="text-[#10B981]">Copied</span>
                                        </>
                                      ) : (
                                        <>
                                          <Copy className="w-3 h-3" />
                                          <span>Copy code</span>
                                        </>
                                      )}
                                    </button>
                                  </div>
                                  <pre className="p-3 text-xs overflow-x-auto text-[#F5F5F7] font-mono leading-relaxed">
                                    <code>{children}</code>
                                  </pre>
                                </div>
                              );
                            },
                          }}
                        >
                          {msg.text}
                        </ReactMarkdown>
                      ) : (
                        <div className="flex items-center gap-2.5 text-xs text-[#A1A1AA] py-1" aria-label="ClariAI is thinking">
                          <span className="clariai-wave flex items-center gap-1" aria-hidden="true">
                            <span />
                            <span />
                            <span />
                          </span>
                          <span className="text-[#A1A1AA] font-medium">ClariAI is thinking…</span>
                        </div>
                      )}
                    </div>

                    {/* Bottom Action Bar for Assistant Messages */}
                    {!isUser && msg.text && (
                      <div className="flex items-center justify-between pt-2 border-t border-[#30303A] text-xs text-[#A1A1AA]">
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleCopyText(msg.id, msg.text)}
                            className="p-1 hover:text-[#F5F5F7] hover:bg-[#20202A] rounded-md transition-colors cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#7C3AED]"
                            aria-label="Copy ClariAI's response to clipboard"
                            title="Copy response"
                          >
                            {copiedId === msg.id ? (
                              <Check className="w-3.5 h-3.5 text-[#10B981]" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                          </button>

                          <button
                            type="button"
                            onClick={() => setLikedMap({ ...likedMap, [msg.id]: !isLiked })}
                            className={`p-1 hover:text-[#F5F5F7] hover:bg-[#20202A] rounded-md transition-colors cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#7C3AED] ${
                              isLiked ? 'text-[#10B981]' : ''
                            }`}
                            aria-pressed={Boolean(isLiked)}
                            aria-label="Mark this response as helpful"
                            title="Helpful response"
                          >
                            <ThumbsUp className="w-3.5 h-3.5" />
                          </button>

                          {/* Live generating indicator */}
                          {isLoading && msg.id === messages[messages.length - 1]?.id && (
                            <span className="flex items-center gap-1.5 text-[#C4B5FD]" aria-live="polite">
                              <Loader2 className="w-3 h-3 animate-spin" aria-hidden="true" />
                              <span className="text-[10px] font-medium tracking-wide">ClariAI is generating…</span>
                            </span>
                          )}
                        </div>

                        <span className="text-[10px] text-[#71717A] font-mono">
                          {msg.timestamp}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Bottom Area: Capsule Chat Input Bar when in active chat conversation */}
      {messages.length > 0 && (
        <div className="space-y-3 pt-2 relative">
          {renderInputCapsule(false)}

          {/* Usage Hint + Tagline Disclaimer */}
          <div className="text-center space-y-1 pt-1 pb-1">
            <p className="text-[11px] text-[#71717A] font-normal">
              Press <span className="font-mono text-[#A1A1AA] bg-[#191920] border border-[#30303A] px-1.5 py-0.5 rounded text-[10px]">Enter</span> to send ·{' '}
              <span className="font-mono text-[#A1A1AA] bg-[#191920] border border-[#30303A] px-1.5 py-0.5 rounded text-[10px]">Shift + Enter</span> for a new line
            </p>
            <p className="text-[11px] text-[#71717A] font-normal leading-relaxed max-w-xl mx-auto">
              ClariAI — Understand Before You Agree. AI responses can make mistakes; verify important figures with the original document.
            </p>
          </div>
        </div>
      )}

      {/* Tagline Disclaimer when empty */}
      {messages.length === 0 && (
        <div className="text-center pt-2 pb-1">
          <p className="text-[11px] text-[#71717A] font-normal leading-relaxed max-w-xl mx-auto">
            ClariAI — Understand Before You Agree. AI responses can make mistakes; verify important figures with the original document.
          </p>
        </div>
      )}
    </div>
  );
};
