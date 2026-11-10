import { DocumentAnalysis, ComparisonResult, DocumentCategory, Language, LoanPreferences, InsurancePreferences, ChatMessage } from '../types/document';
import { SAMPLE_ANALYSES } from '../data/sampleDocuments';
import { auth } from '../firebase/config';
import { API_BASE } from './apiBase';

/**
 * Builds request headers, attaching the signed-in user's Firebase ID token when
 * one is available. The server verifies this token to attribute document and
 * chat requests to their owner; it never trusts a client-supplied user id.
 *
 * If no token can be obtained the request still proceeds; the server then treats
 * it as anonymous and will not expose anyone else's cached document data.
 */
async function authHeaders(): Promise<Record<string, string>> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  try {
    const user = auth.currentUser;
    if (user) {
      const token = await user.getIdToken();
      headers.Authorization = `Bearer ${token}`;
    }
  } catch (err) {
    console.warn('Could not obtain a Firebase ID token for this request:', err);
  }
  return headers;
}

export async function analyzeDocumentAPI(params: {
  documentText?: string;
  fileBase64?: string;
  mimeType?: string;
  fileName: string;
  category: DocumentCategory;
  language: Language;
  userRequirements?: LoanPreferences | InsurancePreferences | null;
  documentId?: string;
}): Promise<DocumentAnalysis> {
  try {
    const res = await fetch(`${API_BASE}/api/analyze-document`, {
      method: 'POST',
      headers: await authHeaders(),
      body: JSON.stringify(params),
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || `Server responded with ${res.status}`);
    }

    const json = await res.json();
    if (json.data) {
      return {
        ...json.data,
        documentId: params.documentId || 'doc-' + Date.now(),
        language: params.language,
        analyzedAt: new Date().toISOString(),
      };
    }
    throw new Error('Invalid response structure from analysis server');
  } catch (err: any) {
    console.warn('API call failed or unavailable, checking fallback:', err);
    // If it's a known sample document, return the rich sample analysis
    if (params.documentId && SAMPLE_ANALYSES[params.documentId]) {
      return SAMPLE_ANALYSES[params.documentId];
    }
    // Otherwise re-throw error for UI handling
    throw err;
  }
}

export interface ChatApiResponse {
  answer: string;
  searchSources?: Array<{ title: string; uri: string }>;
  webSearchQueries?: string[];
}

export async function sendChatMessageAPI(params: {
  message: string;
  documentId?: string;
  documentText?: string;
  fileBase64?: string;
  mimeType?: string;
  fileName?: string;
  history?: ChatMessage[];
  language: Language;
  useSearch?: boolean;
}): Promise<ChatApiResponse> {
  const res = await fetch(`${API_BASE}/api/chat`, {
    method: 'POST',
    headers: await authHeaders(),
    body: JSON.stringify({
      ...params,
      history: (params.history || []).slice(-8).map((m) => ({ role: m.role, text: m.text })),
    }),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || `Server responded with ${res.status}`);
  }

  const data = await res.json();
  return {
    answer: data.answer || "I'm here to help! Ask me anything, or attach a document for deep analysis.",
    searchSources: data.searchSources || [],
    webSearchQueries: data.webSearchQueries || [],
  };
}

export async function streamChatMessageAPI(
  params: {
    message: string;
    documentId?: string;
    documentText?: string;
    fileBase64?: string;
    mimeType?: string;
    fileName?: string;
    history?: ChatMessage[];
    language: Language;
    useSearch?: boolean;
  },
  onChunk: (text: string) => void,
  signal?: AbortSignal
): Promise<void> {
  const headers = await authHeaders();
  const body = JSON.stringify({
    ...params,
    history: (params.history || []).slice(-8).map((m) => ({ role: m.role, text: m.text })),
  });

  // TRUE TOKEN STREAMING: consume the server's SSE stream so text appears the
  // instant each token is generated. Previously this awaited the full
  // non-streaming answer and then replayed it with an artificial 10ms/word
  // timer, which doubled perceived latency.
  let res: Response;
  try {
    res = await fetch(`${API_BASE}/api/chat-stream`, {
      method: 'POST',
      headers,
      body,
      signal,
    });
  } catch (err: any) {
    if (signal?.aborted || err?.name === 'AbortError') throw err;
    throw new Error('Streaming request failed');
  }

  if (!res.ok || !res.body) {
    throw new Error(`Stream server returned ${res.status}`);
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let delivered = false;

  const processEvent = (eventData: string) => {
    const payloadText = eventData.trim();
    if (!payloadText) return;
    if (!payloadText.startsWith('data:')) return;

    const json = payloadText.slice(5).trim();
    if (!json) return;
    if (json === '[DONE]') return;

    let payload: any;
    try {
      payload = JSON.parse(json);
    } catch {
      // Ignore malformed keep-alive/heartbeat portions.
      return;
    }
    if (payload?.error) {
      throw new Error(payload.error);
    }
    if (typeof payload?.text === 'string' && payload.text) {
      delivered = true;
      onChunk(payload.text);
    }
  };

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    let separatorIndex = buffer.indexOf('\n\n');
    while (separatorIndex !== -1) {
      const eventData = buffer.slice(0, separatorIndex);
      buffer = buffer.slice(separatorIndex + 2);
      processEvent(eventData);
      separatorIndex = buffer.indexOf('\n\n');
    }
  }

  if (buffer.trim()) processEvent(buffer);

  if (!delivered) {
    throw new Error('Streaming produced empty output');
  }
}

export async function compareDocumentsAPI(params: {
  documents: Array<{
    id: string;
    name: string;
    text: string;
    category: DocumentCategory;
    summary?: any;
  }>;
  category: DocumentCategory;
  userRequirements?: any;
  language: Language;
}): Promise<ComparisonResult> {
  try {
    const res = await fetch(`${API_BASE}/api/compare-documents`, {
      method: 'POST',
      headers: await authHeaders(),
      body: JSON.stringify(params),
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || `Server responded with ${res.status}`);
    }

    const json = await res.json();
    if (json.data) {
      return json.data;
    }
    throw new Error('Comparison data missing in server response');
  } catch (err: any) {
    // Do NOT fabricate a comparison locally. Inventing interest rates, premiums or
    // deductibles that are absent from the uploaded documents would mislead the user.
    console.warn('Compare API error:', err);
    throw err instanceof Error ? err : new Error('Unable to compare documents right now.');
  }
}

export async function detectAgreementAPI(params: {
  url?: string;
  pageTitle?: string;
  headings?: string[];
  paragraphs?: string[];
  bodyText?: string;
  hasCheckbox?: boolean;
  isModal?: boolean;
  isFooterOnly?: boolean;
  isNavOnly?: boolean;
  pageContext?: string;
}) {
  const res = await fetch(`${API_BASE}/api/agreement/detect`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  if (!res.ok) {
    throw new Error(`Failed to evaluate agreement detection: ${res.status}`);
  }
  return await res.json();
}

export async function analyzeAgreementAPI(params: {
  text: string;
  title?: string;
  agreement?: any;
}) {
  const res = await fetch(`${API_BASE}/api/agreement/analyze`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  if (!res.ok) {
    throw new Error(`Failed to analyze agreement: ${res.status}`);
  }
  return await res.json();
}

export async function ingestAgreementAPI(params: {
  source?: string;
  title?: string;
  text: string;
  sourceUrl?: string;
  documentType?: string;
}) {
  const res = await fetch(`${API_BASE}/api/agreement/ingest`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  if (!res.ok) {
    throw new Error(`Failed to ingest agreement: ${res.status}`);
  }
  return await res.json();
}

