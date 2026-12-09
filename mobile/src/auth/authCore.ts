import { ApiClient, ApiError, NetworkError } from '../api/client';

export type Session = { token: string; email: string };

export interface SessionStorage {
  load(): Promise<Session | null>;
  save(s: Session): Promise<void>;
  clear(): Promise<void>;
}

type AuthApi = Pick<ApiClient, 'login' | 'register' | 'me'>;
export type AuthOutcome = { ok: true; email: string } | { ok: false; error: string };

export function messageFor(e: unknown): string {
  if (e instanceof NetworkError) return 'No connection. Check your internet and try again.';
  if (e instanceof ApiError) return e.message;
  return 'Something went wrong. Please try again.';
}

/** Signs in or creates an account, then remembers the session on the phone. */
export async function authenticate(
  kind: 'login' | 'register',
  email: string,
  password: string,
  deps: { api: AuthApi; storage: SessionStorage; setToken: (t: string | null) => void },
): Promise<AuthOutcome> {
  try {
    const clean = email.trim().toLowerCase();
    const res = kind === 'login' ? await deps.api.login(clean, password) : await deps.api.register(clean, password);
    deps.setToken(res.token);
    await deps.storage.save({ token: res.token, email: res.user.email });
    return { ok: true, email: res.user.email };
  } catch (e) {
    deps.setToken(null);
    return { ok: false, error: messageFor(e) };
  }
}

/**
 * On app start: load the saved session and check it with the server.
 * Offline or a server problem keeps the person signed in; only "unauthorized" signs them out.
 */
export async function restoreSession(deps: { api: AuthApi; storage: SessionStorage; setToken: (t: string | null) => void }): Promise<string | null> {
  let saved: Session | null = null;
  try {
    saved = await deps.storage.load();
  } catch {
    return null;
  }
  if (!saved) return null;
  deps.setToken(saved.token);
  try {
    const { user } = await deps.api.me();
    return user.email;
  } catch (e) {
    if (e instanceof ApiError && e.status === 401) {
      deps.setToken(null);
      await deps.storage.clear().catch(() => undefined);
      return null;
    }
    return saved.email;
  }
}

export async function endSession(deps: { storage: SessionStorage; setToken: (t: string | null) => void }): Promise<void> {
  deps.setToken(null);
  await deps.storage.clear().catch(() => undefined);
}
