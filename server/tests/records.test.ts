import request from 'supertest';
import { recordId } from '../../mobile/src/sync/records';
import { setup } from './helpers';

it('accepts the ids the phone makes for real EPUB locations', async () => {
  const { app } = setup();
  const token = (await request(app).post('/auth/register').send({ email: 'a@b.com', password: 'password123' })).body.token;
  const id = recordId('highlight', 'hl-bk-0123456789abcdef-epubcfi(/6/4[ch1]!/4/2,/1:0,/1:5)');
  const res = await request(app)
    .post('/sync/push')
    .set('authorization', `Bearer ${token}`)
    .send({ records: [{ id, kind: 'highlight', updatedAt: '2026-12-06T10:00:00.000Z', data: { id: 'x' } }] });
  expect(res.status).toBe(200);
  expect(res.body.applied).toEqual([id]);
});
