import request from 'supertest';
import { setup } from './helpers';

const creds = { email: 'a@b.com', password: 'password123' };
const tick = () => new Promise((r) => setTimeout(r, 100));

async function start() {
  const mails: string[] = [];
  const t = setup({ mailer: async (_to, _s, text) => { mails.push(text); } });
  await request(t.app).post('/auth/register').send(creds);
  await request(t.app).post('/auth/forgot').send({ email: creds.email });
  await tick();
  const code = /\d{6}/.exec(mails[0])![0];
  const reset = (c: string) => request(t.app).post('/auth/reset').send({ email: creds.email, code: c, password: 'newpassword1' });
  return { ...t, mails, code, reset };
}

it('sets a new password once with the emailed code', async () => {
  const { app, code, reset } = await start();
  expect((await reset(code)).status).toBe(200);
  expect((await reset(code)).status).toBe(400);
  expect((await request(app).post('/auth/login').send({ ...creds, password: 'newpassword1' })).status).toBe(200);
});

it('locks the code after five wrong tries', async () => {
  const { code, reset } = await start();
  const wrong = code === '000000' ? '111111' : '000000';
  for (let i = 0; i < 5; i++) await reset(wrong);
  expect((await reset(code)).status).toBe(400);
});

it('expires the code', async () => {
  const { code, reset, clock } = await start();
  clock.advance(16 * 60_000);
  expect((await reset(code)).status).toBe(400);
});

it('sends nothing for an unknown email but answers the same', async () => {
  const { app, mails } = await start();
  expect((await request(app).post('/auth/forgot').send({ email: 'no@b.com' })).status).toBe(200);
  await tick();
  expect(mails).toHaveLength(1);
});
