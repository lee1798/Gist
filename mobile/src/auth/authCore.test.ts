import { ApiError, NetworkError } from '../api/client';
import { authenticate, endSession, messageFor, restoreSession, Session, SessionStorage } from './authCore';

function setup(over: Partial<Record<'login' | 'register' | 'me', any>> = {}, saved: Session | null = null) {
  let stored = saved;
  let token: string | null = null;
  const storage: SessionStorage = {
    load: async () => stored,
    save: async (s) => void (stored = s),
    clear: async () => void (stored = null),
  };
  const api = {
    login: jest.fn(async () => ({ token: 't1', user: { id: 'u', email: 'a@b.com' } })),
    register: jest.fn(async () => ({ token: 't2', user: { id: 'u', email: 'new@b.com' } })),
    me: jest.fn(async () => ({ user: { id: 'u', email: 'a@b.com' } })),
    ...over,
  };
  return { api, storage, setToken: (t: string | null) => void (token = t), get token() { return token; }, get stored() { return stored; } };
}

describe('authenticate', () => {
  it('signs in, sets the token and saves the session', async () => {
    const s = setup();
    const r = await authenticate('login', '  A@B.com ', 'password1', s);
    expect(r).toEqual({ ok: true, email: 'a@b.com' });
    expect(s.api.login).toHaveBeenCalledWith('a@b.com', 'password1');
    expect(s.token).toBe('t1');
    expect(s.stored).toEqual({ token: 't1', email: 'a@b.com' });
  });
  it('creates an account with register', async () => {
    const s = setup();
    expect(await authenticate('register', 'new@b.com', 'password1', s)).toEqual({ ok: true, email: 'new@b.com' });
    expect(s.api.register).toHaveBeenCalled();
  });
  it('shows the server message for a wrong password and keeps no token', async () => {
    const s = setup({ login: async () => { throw new ApiError(401, 'invalid_credentials', 'The email or password is not right.'); } });
    expect(await authenticate('login', 'a@b.com', 'x', s)).toEqual({ ok: false, error: 'The email or password is not right.' });
    expect(s.token).toBeNull();
    expect(s.stored).toBeNull();
  });
  it('says so when there is no connection', async () => {
    const s = setup({ login: async () => { throw new NetworkError('x'); } });
    const r = await authenticate('login', 'a@b.com', 'password1', s);
    expect(r).toEqual({ ok: false, error: 'No connection. Check your internet and try again.' });
  });
});

describe('restoreSession', () => {
  const saved = { token: 'old', email: 'a@b.com' };
  it('returns null when nothing is saved', async () => {
    expect(await restoreSession(setup())).toBeNull();
  });
  it('keeps a valid session', async () => {
    const s = setup({}, saved);
    expect(await restoreSession(s)).toBe('a@b.com');
    expect(s.token).toBe('old');
  });
  it('signs out when the server says the token is no good', async () => {
    const s = setup({ me: async () => { throw new ApiError(401, 'unauthorized', 'Please sign in again.'); } }, saved);
    expect(await restoreSession(s)).toBeNull();
    expect(s.token).toBeNull();
    expect(s.stored).toBeNull();
  });
  it('stays signed in when offline or the server has a problem', async () => {
    const off = setup({ me: async () => { throw new NetworkError('x'); } }, saved);
    expect(await restoreSession(off)).toBe('a@b.com');
    const down = setup({ me: async () => { throw new ApiError(500, 'internal', 'x'); } }, saved);
    expect(await restoreSession(down)).toBe('a@b.com');
    expect(down.stored).toEqual(saved);
  });
});

describe('endSession and messageFor', () => {
  it('clears the token and the saved session', async () => {
    const s = setup({}, { token: 't', email: 'a@b.com' });
    s.setToken('t');
    await endSession(s);
    expect(s.token).toBeNull();
    expect(s.stored).toBeNull();
  });
  it('has a generic message for unknown errors', () => {
    expect(messageFor(new Error('boom'))).toBe('Something went wrong. Please try again.');
  });
});
