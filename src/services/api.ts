import { DocumentAnalysis, ComparisonResult, DocumentCategory, Language, LoanPreferences, InsurancePreferences, ChatMessage } from '../types/document';
import { auth } from '../firebase/config';
import { getApiBase, isStaticOnlyHost } from './apiBase';
import { calculateAgreementConfidence } from '../../extension/shared/scoring';

const STATIC_BACKEND_HELP =
  'AI backend is not connected on this static site. Open Settings → Backend Connection and enter your running ClariAI server URL (e.g. http://localhost:3000 or your HTTPS server URL).';

/**
 * Builds request headers, attaching the signed-in user's Firebase ID token when
 * one is available. The server verifies this token to attribute document and
 * chat requests to their owner; it never trusts a client-supplied user id.
 */
export async function authHeaders(): Promise<Record<string, string>> {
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

async function parseErrorResponse(res: Response, fallback: string): Promise<string> {
  if ((res.status === 404 || res.status === 405) && isStaticOnlyHost()) {
    return STATIC_BACKEND_HELP;
  }
  try {
    const ct = res.headers.get('content-type') || '';
    if (ct.includes('application/json')) {
      const err = await res.json();
      if (err?.error) return String(err.error);
    }
  } catch {
    /* ignore JSON parse failure */
  }
  return `${fallback} (HTTP ${res.status})`;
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
  const res = await fetch(`${getApiBase()}/api/analyze-document`, {
    method: 'POST',
    headers: await authHeaders(),
    body: JSON.stringify(params),
  });

  if (!res.ok) {
    throw new Error(await parseErrorResponse(res, 'Failed to analyze document'));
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
  const res = await fetch(`${getApiBase()}/api/chat`, {
    method: 'POST',
    headers: await authHeaders(),
    body: JSON.stringify({
      ...params,
      history: (params.history || []).slice(-10).map((m) => ({ role: m.role, text: m.text })),
    }),
  });

  if (!res.ok) {
    throw new Error(await parseErrorResponse(res, 'Chat request failed'));
  }

  const data = await res.json();
  return {
    answer: data.answer || "I'm ready. What document or question would you like to review?",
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
    history: (params.history || []).slice(-10).map((m) => ({ role: m.role, text: m.text })),
  });

  let res: Response;
  try {
    res = await fetch(`${getApiBase()}/api/chat-stream`, {
      method: 'POST',
      headers,
      body,
      signal,
    });
  } catch (err: any) {
    if (signal?.aborted || err?.name === 'AbortError') throw err;
    throw new Error(
      isStaticOnlyHost()
        ? STATIC_BACKEND_HELP
        : 'Unable to reach ClariAI server. Please ensure the backend is running.'
    );
  }

  if (!res.ok || !res.body) {
    throw new Error(await parseErrorResponse(res, 'Streaming chat failed'));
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
    if (!json || json === '[DONE]') return;

    let payload: any;
    try {
      payload = JSON.parse(json);
    } catch {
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
  const res = await fetch(`${getApiBase()}/api/compare-documents`, {
    method: 'POST',
    headers: await authHeaders(),
    body: JSON.stringify(params),
  });

  if (!res.ok) {
    throw new Error(await parseErrorResponse(res, 'Failed to compare documents'));
  }

  const json = await res.json();
  if (json.data) {
    return json.data;
  }
  throw new Error('Comparison data missing in server response');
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
  try {
    const base = getApiBase();
    if (base || !isStaticOnlyHost()) {
      const res = await fetch(`${base}/api/agreement/detect`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(params),
      });
      const ct = res.headers.get('content-type') || '';
      if (res.ok && ct.includes('application/json')) {
        return await res.json();
      }
    }
  } catch {
    /* Fall back cleanly to deterministic in-browser scorer below */
  }

  const bodyText = String(params.bodyText || '');
  const breakdown = calculateAgreementConfidence({
    url: params.url || '',
    pageTitle: params.pageTitle || '',
    headings: Array.isArray(params.headings) ? params.headings : [],
    paragraphs: Array.isArray(params.paragraphs) ? params.paragraphs : [],
    bodyText,
    hasCheckboxWithAgreement: Boolean(params.hasCheckbox),
    hasAcceptanceButton: /agree|accept|continue|proceed|submit|order/i.test(bodyText),
    isInsideModalOrDialog: Boolean(params.isModal),
    isFooterOnly: Boolean(params.isFooterOnly),
    isNavOnly: Boolean(params.isNavOnly),
    pageContext: (params.pageContext as any) || 'standalone',
  });
  const hasAgreement = breakdown.score >= 70;
  return {
    hasAgreement,
    confidence: breakdown.score,
    inferredType: breakdown.inferredType,
    title: breakdown.title,
    signals: {
      positive: breakdown.positiveSignals,
      negative: breakdown.negativeSignals,
    },
    reason: hasAgreement
      ? `Agreement detected with confidence score ${breakdown.score}/100`
      : `Confidence score ${breakdown.score}/100 is below threshold 70`,
  };
}

export async function analyzeAgreementAPI(params: {
  text: string;
  title?: string;
  agreement?: any;
}) {
  const res = await fetch(`${getApiBase()}/api/agreement/analyze`, {
    method: 'POST',
    headers: await authHeaders(),
    body: JSON.stringify(params),
  });
  if (!res.ok) {
    throw new Error(await parseErrorResponse(res, 'Failed to analyze agreement'));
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
  const res = await fetch(`${getApiBase()}/api/agreement/ingest`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  if (!res.ok) {
    throw new Error(await parseErrorResponse(res, 'Failed to ingest agreement'));
  }
  return await res.json();
}
