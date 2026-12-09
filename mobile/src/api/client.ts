// Talks to the Gist server (see server/README.md). Not connected to the screens yet.

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message);
  }
}

/** Thrown when the phone cannot reach the server at all (offline, server down). */
export class NetworkError extends Error {}

export type SyncKind = 'progress' | 'bookmark' | 'highlight' | 'flashcard' | 'settings';
export type SyncRecord = { id: string; kind: SyncKind; updatedAt: string; deletedAt?: string | null; data: Record<string, unknown> };
export type PulledRecord = SyncRecord & { seq: number };
export type PushResult = { applied: string[]; rejected: { id: string; reason: 'stale' | 'future_timestamp' }[]; serverTime: string };
export type PullResult = { records: PulledRecord[]; nextAfter: number; hasMore: boolean };
export type TranslateResult = { word: string; translation: string; meaning: string; pos?: string; cached: boolean };
export type AuthResult = { token: string; user: { id: string; email: string } };

type Options = {
  baseUrl: string;
  getToken: () => string | null;
  fetchFn?: typeof fetch;
  /** A free server that has gone to sleep can take about a minute to wake, so wait that long. */
  timeoutMs?: number;
  /** After this long without an answer, onSlow(true) tells the app the server may be waking up. */
  slowAfterMs?: number;
  onSlow?: (slow: boolean) => void;
};

export function createApiClient({ baseUrl, getToken, fetchFn = fetch, timeoutMs = 75_000, slowAfterMs = 4_000, onSlow }: Options) {
  async function call<T>(method: 'GET' | 'POST', path: string, body?: unknown): Promise<T> {
    const headers: Record<string, string> = { 'content-type': 'application/json' };
    const token = getToken();
    if (token) headers.authorization = `Bearer ${token}`;

    const controller = new AbortController();
    let timedOut = false;
    let slow = false;
    const giveUp = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, timeoutMs);
    const slowTimer = setTimeout(() => {
      slow = true;
      onSlow?.(true);
    }, slowAfterMs);
    let res: Response;
    let json: any;
    try {
      res = await fetchFn(baseUrl.replace(/\/$/, '') + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body), signal: controller.signal });
      json = await res.json().catch(() => null);
    } catch {
      throw new NetworkError(timedOut ? 'The server took too long to answer. Try again in a moment.' : 'No connection.');
    } finally {
      clearTimeout(giveUp);
      clearTimeout(slowTimer);
      if (slow) onSlow?.(false);
    }
    if (!res.ok) throw new ApiError(res.status, json?.error?.code ?? 'unknown', json?.error?.message ?? 'Something went wrong.');
    return json as T;
  }

  return {
    register: (email: string, password: string) => call<AuthResult>('POST', '/auth/register', { email, password }),
    login: (email: string, password: string) => call<AuthResult>('POST', '/auth/login', { email, password }),
    me: () => call<{ user: { id: string; email: string } }>('GET', '/auth/me'),
    forgotPassword: (email: string) => call<{ ok: true }>('POST', '/auth/forgot', { email }),
    resetPassword: (email: string, code: string, password: string) => call<{ ok: true }>('POST', '/auth/reset', { email, code, password }),
    exportData: () => call<Record<string, unknown>>('GET', '/auth/export'),
    deleteAccount: (password: string) => call<{ ok: true }>('POST', '/auth/delete', { password }),
    translate: (word: string, sentence?: string) => call<TranslateResult>('POST', '/translate', { word, sentence }),
    syncPush: (records: SyncRecord[]) => call<PushResult>('POST', '/sync/push', { records }),
    syncPull: (after: number, limit = 500) => call<PullResult>('GET', `/sync/pull?after=${after}&limit=${limit}`),
  };
}

export type ApiClient = ReturnType<typeof createApiClient>;
