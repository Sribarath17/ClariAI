/**
 * Builds the Gemini request context for chat / document-question endpoints.
 *
 * Extracted from `server.ts` so the cross-user isolation logic can be unit tested
 * without starting the HTTP server. The critical security property lives in the
 * `uid` argument: the verified Firebase uid passed by the caller (derived from
 * the ID token, never from the request body). The document cache is only read or
 * written under that verified identity.
 */

import { getCachedDocument, setCachedDocument, type CachedDocument } from './documentCache';

export function normalizeGeminiContents(
  rawTurns: Array<{ role: 'user' | 'model'; text?: string; parts?: any[] }>
) {
  const normalized: Array<{ role: 'user' | 'model'; parts: any[] }> = [];

  for (const turn of rawTurns) {
    const parts = turn.parts ? [...turn.parts] : turn.text ? [{ text: turn.text }] : [];
    if (parts.length === 0) continue;

    if (normalized.length > 0 && normalized[normalized.length - 1].role === turn.role) {
      normalized[normalized.length - 1].parts.push(...parts);
    } else {
      normalized.push({
        role: turn.role,
        parts,
      });
    }
  }

  if (normalized.length > 0 && normalized[0].role !== 'user') {
    normalized.shift();
  }

  return normalized;
}

export const CLARIAI_IDENTITY_RULE = `
CLARIAI IDENTITY (MANDATORY):
- Your name is ClariAI ("Understand Before You Agree."), an AI assistant developed by Sribarath B R (second-year Information Technology student at K.S.R. College of Engineering), powered by Google Gemini on the backend.
- NEVER identify yourself as ChatGPT, GPT, GPT-4, OpenAI, or any third-party assistant. Never claim to be created by OpenAI.
- If asked who you are, who built you, or whether you are ChatGPT/OpenAI, clearly explain that you are ClariAI, developed by Sribarath B R.`;

/**
 * Shared plain-English rules injected into every ClariAI system prompt
 * (normal chat, document chat, and agreement analysis). Applied after the
 * language selection so Tamil/Hindi variants keep their own natural style.
 */
export const PLAIN_ENGLISH_RULES = `
SIMPLE-ENGLISH STYLE (ALWAYS APPLY):
- Use short sentences — one idea per sentence, ideally under 20 words. New line for each point worth noticing.
- Use everyday words instead of legal or technical jargon: "end" instead of "terminate", "even though" instead of "notwithstanding", "under" instead of "pursuant to", "payment" instead of "remuneration".
- If a legal or technical term is unavoidable, explain it immediately in brackets in simple words. Example: "liquidated damages (a fixed penalty you pay for breaking the contract)".
- Address the reader directly as "you", and name the other side plainly ("the company", "the lender", "the insurer") — never formal labels like "the party of the first part".
- Make numbers concrete and honest: quote the exact amount from the document and say who pays and when. Example: "You pay a ₹500 late fee if you miss an instalment."
- Prefer a short bulleted list over one dense paragraph. Bold the term each bullet explains.
- Never use stiff filler: "aforementioned", "hereunder", "as per", "kindly", "be advised".
- If something is not stated or you are unsure, say it plainly: "The document doesn't mention this." — no guesswork.`;

export function isDocumentQuery(
  query: string,
  hasNewDocUpload: boolean,
  hasActiveDoc: boolean = false
): boolean {
  if (hasNewDocUpload) return true;
  const q = query.toLowerCase().replace(/[^a-z0-9? ]/g, '').trim();
  if (!q) return true;
  const commonConversational = [
    'hi', 'hello', 'hey', 'how are you', 'how are you?', 'who are you', 'who are you?',
    'good morning', 'good evening', 'good afternoon', 'what can you do', 'what can you do?',
    'help', 'thanks', 'thank you', 'bye', 'goodbye'
  ];
  if (commonConversational.includes(q)) return false;

  // Whenever a document is active/cached in the current session, treat any
  // non-greeting question (e.g. "summarize this", "what are the risks?") as
  // grounded in that document rather than dropping the document context.
  if (hasActiveDoc) return true;

  const docKeywords = [
    'document', 'doc', 'agreement', 'contract', 'loan', 'insurance', 'policy', 'emi',
    'interest', 'clause', 'penalty', 'terms', 'condition', 'page', 'section', 'coverage',
    'premium', 'deductible', 'foreclosure', 'repayment', 'borrower', 'lender', 'sign',
    'source', 'fee', 'charge', 'rate', 'cancel', 'tenure', 'collateral',
    'summarize', 'summary', 'risk', 'warning', 'exclusion', 'waiting', 'refund', 'renewal'
  ];
  return docKeywords.some((k) => q.includes(k));
}

/**
 * Separate PATH A (Normal Chat) from PATH B (Document Analysis).
 *
 * @param body   Raw request body.
 * @param uid    Verified Firebase uid, or `null` for anonymous callers. Anonymous
 *               callers never read from or write to the shared document cache;
 *               they may only use the inline document supplied with the request.
 * @param knowledgeBase  Admin-fed knowledge base text (may be null).
 */
export function buildChatContext(body: any, uid: string | null, knowledgeBase: string | null) {
  const {
    message,
    question,
    documentId,
    documentText,
    fileBase64,
    mimeType,
    fileName,
    history = [],
    language = 'English',
    useSearch = false,
  } = body;

  // Input bounds: cap oversized chat messages and inline documents so a single
  // request can neither drive runaway token cost nor exhaust the context window.
  const MAX_QUERY_CHARS = 20000;
  const MAX_DOC_TEXT_CHARS = 200000;
  const MAX_HISTORY_TURNS = 12;

  const userQuery = String(message || question || '').trim().slice(0, MAX_QUERY_CHARS);

  // 1. Check the per-user server-side document cache. This is ONLY consulted for
  //    an authenticated caller; the cache is namespaced and ownership-checked.
  let cachedDoc: CachedDocument | undefined;
  if (uid) {
    if (documentId) {
      cachedDoc = getCachedDocument(uid, documentId);
    }
    if (!cachedDoc && fileName) {
      cachedDoc = getCachedDocument(uid, fileName);
    }
  }

  // If a new document payload was attached, scope it to the verified owner and
  // cache it for fast subsequent queries. Anonymous callers get an ephemeral
  // copy for this request only (never stored, never shared).
  const hasNewUpload = Boolean(documentText || fileBase64);
  if (hasNewUpload) {
    const key = documentId || (fileName ? 'doc-' + fileName : 'doc-' + Date.now());
    const docText = documentText || (fileBase64 ? Buffer.from(fileBase64, 'base64').toString('utf-8') : '');
    cachedDoc = {
      id: key,
      name: fileName || 'Uploaded Document',
      category: 'General',
      text: (docText || '').slice(0, MAX_DOC_TEXT_CHARS),
      fileBase64,
      mimeType,
      cachedAt: Date.now(),
      ownerId: uid || '',
    };
    setCachedDocument(cachedDoc);
  }

  const hasDocContent = Boolean(cachedDoc && (cachedDoc.text || cachedDoc.fileBase64));
  const isDocumentChat = Boolean(
    hasDocContent && isDocumentQuery(userQuery, hasNewUpload, hasDocContent)
  );
  const rawTurns: Array<{ role: 'user' | 'model'; parts?: any[]; text?: string }> = [];
  let systemPrompt = '';

  if (!isDocumentChat) {
    // ==========================================
    // PATH A — NORMAL CHAT (FAST, STREAMING, COMPACT)
    // ==========================================
    systemPrompt = `You are ClariAI — an intelligent, direct AI assistant specializing in document understanding, contracts, finance, and general questions.
Rules:
- NEVER use cliché robotic openers (do NOT say "Hello! How can I help you today?", "How may I assist you?", "As an AI model...", or claim to be ChatGPT/OpenAI).
- When the user sends a greeting (e.g., "hi", "hello"), greet them back naturally as ClariAI without filler phrases.
- Answer questions directly, thoughtfully, and clearly with strong substance.
- For technical, financial, or legal questions, explain clearly with precision and clean markdown.
- Language: Respond in ${language}. Use clean, readable markdown.` + CLARIAI_IDENTITY_RULE + PLAIN_ENGLISH_RULES;

    const isSimpleGreeting = ['hi', 'hello', 'hey', 'how are you', 'who are you', 'good morning'].includes(userQuery.toLowerCase().replace(/[^a-z ]/g, '').trim());
    const recentHistory = isSimpleGreeting ? [] : (Array.isArray(history) ? history.slice(-MAX_HISTORY_TURNS) : []);
    for (const msg of recentHistory) {
      if (msg?.role && msg?.text) {
        rawTurns.push({
          role: msg.role === 'assistant' ? 'model' : 'user',
          text: String(msg.text).slice(0, 6000),
        });
      }
    }

    rawTurns.push({ role: 'user', text: userQuery });
  } else {
    // ==========================================
    // PATH B — DOCUMENT ANALYSIS (REUSE CACHE, ACCURATE, STREAMING)
    // ==========================================
    const docName = cachedDoc?.name || fileName || 'Uploaded Document';
    systemPrompt = `You are ClariAI — premier specialist in document understanding, loan terms, and insurance policies.
Tagline: "Understand Before You Agree."
Document Name: "${docName}"

DOCUMENT ANALYSIS RULES:
1. Prioritize factual accuracy strictly from the provided document.
2. Translate complex legal, banking, insurance, or financial jargon into simple, everyday English.
3. Cite exact sections, clauses, or page numbers when available (e.g. "Source: Section 3.2").
4. If a fact, fee, interest rate, or penalty is NOT stated in the document, you MUST explicitly state: "I couldn't find this information in the uploaded document."
5. Never invent or assume facts outside the document.
6. Language: Provide response in ${language}. Use structured Markdown with bullet points and bold key terms.` + CLARIAI_IDENTITY_RULE + PLAIN_ENGLISH_RULES;

    // Inject document once as context reference at the start of turns
    const docParts: any[] = [];
    if (cachedDoc?.fileBase64 && cachedDoc.mimeType && cachedDoc.mimeType !== 'text/plain') {
      docParts.push({
        inlineData: { mimeType: cachedDoc.mimeType, data: cachedDoc.fileBase64 },
      });
      docParts.push({ text: `[REFERENCE DOCUMENT: "${docName}"]` });
    } else {
      docParts.push({ text: `[REFERENCE DOCUMENT: "${docName}"]:\n\n${(cachedDoc?.text || '').slice(0, 80000)}` });
    }

    rawTurns.push({ role: 'user', parts: docParts });
    rawTurns.push({ role: 'model', text: `I have loaded "${docName}". What would you like to know about it?` });

    // Recent history turns (bounded)
    const recentHistory = Array.isArray(history) ? history.slice(-MAX_HISTORY_TURNS) : [];
    for (const msg of recentHistory) {
      if (msg?.role && msg?.text) {
        rawTurns.push({
          role: msg.role === 'assistant' ? 'model' : 'user',
          text: String(msg.text).slice(0, 6000),
        });
      }
    }

    rawTurns.push({ role: 'user', text: userQuery });
  }

  // Inject official administrator-fed knowledge base so the AI understands all fed data and answers questions from it
  if (knowledgeBase) {
    systemPrompt += `\n\n[OFFICIAL KNOWLEDGE BASE - FED BY ADMINISTRATOR]:
${knowledgeBase}

IMPORTANT KNOWLEDGE BASE INSTRUCTIONS:
- The facts listed above are authoritative knowledge fed by the administrator.
- If the user asks ANY question related to, addressed by, or about any fact above (such as developer identity, college, project origins, custom rules, or data points stated above), you MUST accurately answer using the exact facts from this knowledge base.
- Prioritize these official facts above generic assumptions.
- For questions not covered by the knowledge base, answer directly and intelligently using your general knowledge.`;
  }

  const contents = normalizeGeminiContents(rawTurns);

  const config: any = {
    systemInstruction: systemPrompt,
  };

  // Only use low thinking for deep document analysis, keeping normal chat ultra-fast
  if (isDocumentChat) {
    config.thinkingConfig = {
      thinkingLevel: 'low',
    };
  }

  if (useSearch) {
    config.tools = [{ googleSearch: {} }];
  }

  return { contents, config, isDocumentChat, userQuery };
}
