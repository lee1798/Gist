import request from 'supertest';
import { setup } from './helpers';

it('exports and then deletes an account', async () => {
  const { app } = setup();
  const creds = { email: 'a@b.com', password: 'password123' };
  const token = (await request(app).post('/auth/register').send(creds)).body.token;
  const auth = { authorization: `Bearer ${token}` };
  await request(app).post('/sync/push').set(auth).send({ records: [{ id: 'flashcard:1', kind: 'flashcard', updatedAt: '2026-12-06T10:00:00.000Z', data: { word: 'gist' } }] });

  const out = await request(app).get('/auth/export').set(auth);
  expect(out.body.records).toHaveLength(1);
  expect(JSON.stringify(out.body)).not.toContain('passwordHash');

  expect((await request(app).post('/auth/delete').set(auth).send({ password: 'wrong' })).status).toBe(403);
  expect((await request(app).post('/auth/delete').set(auth).send({ password: creds.password })).status).toBe(200);
  expect((await request(app).get('/sync/pull').set(auth)).status).toBe(401);
  expect((await request(app).post('/auth/login').send(creds)).status).toBe(401);
});
