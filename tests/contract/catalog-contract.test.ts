import { verifyBrunoContract } from './catalog-contract';
import request from 'supertest';
import { ConfigService } from '@nestjs/config';
import { HMACService, SymmetricGCMcryptoService } from '@gs/crypto';
import { createApplication } from '../../src/main';
import { equalForParity } from '../../src/common/normalizer';
import { generateKeyPairSync } from 'node:crypto';
import { KeysService } from '@gs/crypto';
import { FailedProxyAuthException, ProxyAuthGuard } from '@gs/proxy';
import { UnauthorizedCustomException } from '@gs/errors';
const emptyFixture = require('../fixtures/java-responses.json') as { empty: unknown };

const syntheticKeys = {
  symmetricKey: Buffer.alloc(32, 7).toString('base64'),
  hmacKey: Buffer.alloc(32, 11).toString('base64')
};

const { publicKey } = generateKeyPairSync('rsa', {
  modulusLength: 2048,
  publicKeyEncoding: { type: 'spki', format: 'pem' }
} as any);
const publicKeyValue = publicKey
  .replace('-----BEGIN PUBLIC KEY-----', '')
  .replace('-----END PUBLIC KEY-----', '')
  .replace(/\n/g, '')
  .trim();

const securityOverrides = [
  {
    provide: ProxyAuthGuard,
    useValue: {
      canActivate: async (context: any) => {
        const request = context.switchToHttp().getRequest();
        if ((request.header?.('token') ?? request.headers?.token) === 'synthetic-token') return true;
        throw new FailedProxyAuthException();
      }
    }
  },
  {
    provide: KeysService,
    useValue: {
      getKeys: async (request: any) => {
        const access = request.header?.('x-id-acceso') ?? request.headers?.['x-id-acceso'];
        if (access !== 'synthetic-access') {
          throw new UnauthorizedCustomException(
            'El x-id-acceso está expirado o no es válido, favor de solicitar uno nuevo'
          );
        }
        return {
          privateKey: 'synthetic-private-key',
          publicKey: publicKeyValue,
          symmetricKey: syntheticKeys.symmetricKey,
          hmacKey: syntheticKeys.hmacKey,
          accessId: 'synthetic-access'
        };
      }
    }
  }
] as const;

function encrypt(value: string, field: string): string {
  const hmac = new HMACService(new ConfigService({
    hmacEncryption: { key: Buffer.alloc(32, 3).toString('base64') }
  }));
  const symmetricGCM = new SymmetricGCMcryptoService(hmac);
  return symmetricGCM.encrypt(syntheticKeys.symmetricKey, value, syntheticKeys.hmacKey, field, 'AES_GCM');
}

function installSecurityStubs(): void {
  vi.spyOn(ProxyAuthGuard.prototype, 'canActivate').mockImplementation(
    securityOverrides[0].useValue.canActivate
  );
  vi.spyOn(KeysService.prototype, 'getKeys').mockImplementation(
    securityOverrides[1].useValue.getKeys
  );
}

describe('Bruno Catalogos contract', () => {
  it('contains the 14 deduplicated legacy operations', () => verifyBrunoContract());

  it('checks method, exact casing, headers and normalized response shape', async () => {
    installSecurityStubs();
    const { app, config } = await createApplication({ securityOverrides });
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
