import request from 'supertest';
import { bearer, registerUser, setup } from './helpers';

describe('POST /auth/register', () => {
  it('creates an account and returns a token', async () => {
    const { app } = setup();
    const res = await request(app).post('/auth/register').send({ email: 'Lufna@Example.com', password: 'secret123' });
    expect(res.status).toBe(201);
    expect(res.body.token).toEqual(expect.any(String));
    expect(res.body.user.email).toBe('lufna@example.com');
    expect(res.body.user.passwordHash).toBeUndefined();
  });

  it('does not store the password in plain text', async () => {
    const { app, repo } = setup();
    await registerUser(app, 'a@example.com', 'secret123');
    const user = await repo.findUserByEmail('a@example.com');
    expect(user!.passwordHash).not.toContain('secret123');
    expect(user!.passwordHash.startsWith('$2')).toBe(true);
  });

  it('rejects an email that is already used, in any letter case', async () => {
    const { app } = setup();
    await registerUser(app, 'a@example.com');
    const res = await request(app).post('/auth/register').send({ email: 'A@EXAMPLE.COM', password: 'password1' });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('email_taken');
  });

  it('rejects a bad email', async () => {
    const { app } = setup();
    const res = await request(app).post('/auth/register').send({ email: 'not-an-email', password: 'password1' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('invalid_request');
  });

  it('rejects a short password', async () => {
    const { app } = setup();
    const res = await request(app).post('/auth/register').send({ email: 'a@example.com', password: 'short' });
    expect(res.status).toBe(400);
    expect(res.body.error.message).toMatch(/at least 8/);
  });

  it('rejects a body that is not JSON', async () => {
    const { app } = setup();
    const res = await request(app).post('/auth/register').set('Content-Type', 'application/json').send('{oops');
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('bad_json');
  });
});

describe('POST /auth/login', () => {
  it('signs in with the right password', async () => {
    const { app } = setup();
    await registerUser(app, 'a@example.com', 'password1');
    const res = await request(app).post('/auth/login').send({ email: 'a@example.com', password: 'password1' });
    expect(res.status).toBe(200);
    expect(res.body.token).toEqual(expect.any(String));
  });

  it('rejects a wrong password', async () => {
    const { app } = setup();
    await registerUser(app, 'a@example.com', 'password1');
    const res = await request(app).post('/auth/login').send({ email: 'a@example.com', password: 'password2' });
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('invalid_credentials');
  });

  it('gives the same answer for an unknown email, so emails cannot be guessed', async () => {
    const { app } = setup();
    await registerUser(app, 'a@example.com', 'password1');
    const wrongPassword = await request(app).post('/auth/login').send({ email: 'a@example.com', password: 'nope-nope-1' });
    const unknownEmail = await request(app).post('/auth/login').send({ email: 'who@example.com', password: 'nope-nope-1' });
    expect(unknownEmail.status).toBe(401);
    expect(unknownEmail.body).toEqual(wrongPassword.body);
  });

  it('limits repeated attempts from the same address', async () => {
    const { app, clock } = setup({ limits: { authPerMinute: 3 } });
    for (let i = 0; i < 3; i++) await request(app).post('/auth/login').send({ email: 'a@example.com', password: 'wrong-pass-1' });
    const blocked = await request(app).post('/auth/login').send({ email: 'a@example.com', password: 'wrong-pass-1' });
    expect(blocked.status).toBe(429);
    expect(blocked.headers['retry-after']).toBeDefined();
    clock.advance(61_000);
    const later = await request(app).post('/auth/login').send({ email: 'a@example.com', password: 'wrong-pass-1' });
    expect(later.status).toBe(401);
  });
});

describe('GET /auth/me', () => {
  it('returns the signed-in user', async () => {
    const { app } = setup();
    const { token } = await registerUser(app, 'a@example.com');
    const res = await request(app).get('/auth/me').set(bearer(token));
    expect(res.status).toBe(200);
    expect(res.body.user.email).toBe('a@example.com');
  });

  it('needs a token', async () => {
    const { app } = setup();
    expect((await request(app).get('/auth/me')).status).toBe(401);
  });

  it('rejects a token that is not valid', async () => {
    const { app } = setup();
    expect((await request(app).get('/auth/me').set(bearer('abc.def.ghi'))).status).toBe(401);
  });
});

describe('general', () => {
  it('answers /health', async () => {
    const { app } = setup();
    const res = await request(app).get('/health');
    expect(res.body).toEqual({ ok: true });
  });

  it('answers unknown routes with a JSON 404 and does not reveal the framework', async () => {
    const { app } = setup();
    const res = await request(app).get('/nope');
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('not_found');
    expect(res.headers['x-powered-by']).toBeUndefined();
  });
});
