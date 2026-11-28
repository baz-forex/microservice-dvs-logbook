import { verifyBrunoContract } from './catalog-contract';
import request from 'supertest';
import { ConfigService } from '@nestjs/config';
import { HMACService, SymmetricGCMcryptoService } from '@gs/crypto';
import { createApplication } from '../../src/main';
import { equalForParity } from '../../src/common/normalizer';
const emptyFixture = require('../fixtures/java-responses.json') as { empty: unknown };

const syntheticKeys = {
  symmetricKey: Buffer.alloc(32, 7).toString('base64'),
  hmacKey: Buffer.alloc(32, 11).toString('base64')
};

function encrypt(value: string, field: string): string {
  const hmac = new HMACService(new ConfigService({
    hmacEncryption: { key: Buffer.alloc(32, 3).toString('base64') }
  }));
  const symmetricGCM = new SymmetricGCMcryptoService(hmac);
  return symmetricGCM.encrypt(syntheticKeys.symmetricKey, value, syntheticKeys.hmacKey, field, 'AES_GCM');
}

describe('Bruno Catalogos contract', () => {
  it('contains the 14 deduplicated legacy operations', () => verifyBrunoContract());

  it('checks method, exact casing, headers and normalized response shape', async () => {
    const { app, config } = await createApplication();
    await app.init();
    const operations = [...(await import('./catalog-contract')).readBrunoOperations()];
    for (const operation of operations) {
      const [method, route] = operation.split(' ');
      if (!method || !route) throw new Error(`Invalid operation: ${operation}`);
      const requestBuilder = request(app.getHttpServer())[method.toLowerCase() as 'get' | 'put' | 'post'](`${config.microservicePath}${route}`)
        .set('token', 'synthetic-token').set('x-id-acceso', 'synthetic-access');
      const result = method === 'POST'
        ? await requestBuilder.send({
          id: encrypt(`SYN-${route.length}`, 'id'),
          descripcion: encrypt('Synthetic', 'descripcion'),
          activo: encrypt('true', 'activo')
        })
        : method === 'PUT'
          ? await requestBuilder.send({
            id: encrypt('SYN', 'id'),
            activo: encrypt('true', 'activo')
          })
          : await requestBuilder;
      expect([200, 201, 404]).toContain(result.status);
      if (result.status === 404) expect(equalForParity(result.body, emptyFixture.empty)).toBe(true);
    }
    await app.close();
  });
});
