import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, serverConfigured, setToken } from '../api/session';
import { authenticate, endSession, restoreSession } from './authCore';
import { secureSessionStorage } from './secureStorage';
import { validateEmail, validatePassword } from './validation';

export type AuthResult = { ok: true } | { ok: false; error: string };

type AuthValue = {
  email: string | null; // null means the person is using the app without an account
  signedIn: boolean;
  ready: boolean; // false while a saved login is being checked at start
  signIn: (email: string, password: string) => Promise<AuthResult>;
  signUp: (email: string, password: string) => Promise<AuthResult>;
  sendReset: (email: string) => Promise<AuthResult>;
  signOut: () => void;
};

const Ctx = createContext<AuthValue | null>(null);
const wait = (ms: number) => new Promise<void>((r) => setTimeout(() => r(), ms));

/**
 * With a server address set (config.ts) this signs in against the real server and keeps the login
 * token in secure storage. Without one it uses a demo: any valid-looking email and 8+ character password.
 */
export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [email, setEmail] = useState<string | null>(null);
  const [ready, setReady] = useState(!serverConfigured);
  const deps = useMemo(() => ({ api, storage: secureSessionStorage, setToken }), []);

  useEffect(() => {
    if (!serverConfigured) return;
    let off = false;
    restoreSession(deps).then((e) => {
      if (off) return;
      setEmail(e);
      setReady(true);
    });
    return () => {
      off = true;
    };
  }, [deps]);

  const check = (e: string, p?: string): AuthResult | null => {
    const err = validateEmail(e) ?? (p === undefined ? null : validatePassword(p));
    return err ? { ok: false, error: err } : null;
  };

  const signIn = useCallback(async (e: string, p: string): Promise<AuthResult> => {
    const bad = check(e, p);
    if (bad) return bad;
    if (serverConfigured) {
      const r = await authenticate('login', e, p, deps);
      if (r.ok) setEmail(r.email);
      return r.ok ? { ok: true } : r;
    }
    await wait(500);
    setEmail(e.trim().toLowerCase());
    return { ok: true };
  }, [deps]);

  const signUp = useCallback(async (e: string, p: string): Promise<AuthResult> => {
    const bad = check(e, p);
    if (bad) return bad;
    if (serverConfigured) {
      const r = await authenticate('register', e, p, deps);
      if (r.ok) setEmail(r.email);
      return r.ok ? { ok: true } : r;
    }
    await wait(500);
    setEmail(e.trim().toLowerCase());
    return { ok: true };
  }, [deps]);

  const sendReset = useCallback(async (e: string): Promise<AuthResult> => {
    const bad = check(e);
    if (bad) return bad;
    if (!serverConfigured) {
      await wait(500);
      return { ok: true };
    }
    try {
      await api.forgotPassword(e.trim());
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err instanceof Error && err.message ? err.message : 'Could not reach the server.' };
    }
  }, []);

  const signOut = useCallback(() => {
    setEmail(null);
    if (serverConfigured) endSession(deps);
  }, [deps]);

  const value = useMemo(() => ({ email, signedIn: email !== null, ready, signIn, signUp, sendReset, signOut }), [email, ready, signIn, signUp, sendReset, signOut]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth(): AuthValue {
  const v = useContext(Ctx);
  if (!v) throw new Error('useAuth must be used inside AuthProvider');
  return v;
}
