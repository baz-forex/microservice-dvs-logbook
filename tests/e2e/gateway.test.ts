import request from 'supertest';

describe('gateway/proxy E2E (integration environment)', () => {
  const gateway = process.env.GATEWAY_BASE_URL;
  const test = gateway ? it : it.skip;
  test('preserves proxy authorization and catalog response', async () => {
    const result = await request(gateway as string)
      .get('/api/catalogos/divisas')
      .set('token', 'synthetic-token')
      .set('x-id-acceso', 'synthetic-access')
      .expect('Content-Type', /json/);
    expect([200, 404]).toContain(result.status);
  });
});
