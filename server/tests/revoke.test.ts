import request from 'supertest';
import { setup } from './helpers';

it('signs out old tokens after a password reset', async () => {
  const mails: string[] = [];
  const { app } = setup({ mailer: async (_t, _s, text) => { mails.push(text); } });
  const creds = { email: 'a@b.com', password: 'password123' };
  const old = (await request(app).post('/auth/register').send(creds)).body.token;
  await request(app).post('/auth/forgot').send({ email: creds.email });
  await new Promise((r) => setTimeout(r, 1100)); // tokens are timed to the second
  const code = /\d{6}/.exec(mails[0])![0];
  await request(app).post('/auth/reset').send({ ...creds, code, password: 'newpassword1' });
  expect((await request(app).get('/sync/pull').set('authorization', `Bearer ${old}`)).status).toBe(401);
  const fresh = (await request(app).post('/auth/login').send({ ...creds, password: 'newpassword1' })).body.token;
  expect((await request(app).get('/sync/pull').set('authorization', `Bearer ${fresh}`)).status).toBe(200);
});
