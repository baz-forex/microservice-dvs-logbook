import { createSign, generateKeyPairSync } from 'node:crypto';
import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { KeysService } from '@gs/crypto';
import { FailedProxyAuthException, ProxyAuthGuard } from '@gs/proxy';
import { UnauthorizedCustomException } from '@gs/errors';
import { of, throwError } from 'rxjs';

function publicKeyValue(publicKey: string): string {
  return publicKey
    .replace('-----BEGIN PUBLIC KEY-----', '')
    .replace('-----END PUBLIC KEY-----', '')
    .replace(/\n/g, '')
    .trim();
}

function token(privateKey: string): string {
  const encode = (value: unknown) => Buffer.from(JSON.stringify(value)).toString('base64url');
  const header = encode({ alg: 'RS256', typ: 'JWT' });
  const payload = encode({ sub: 'synthetic-subject' });
  const signer = createSign('RSA-SHA256');
  signer.update(`${header}.${payload}`);
  return `${header}.${payload}.${signer.sign(privateKey, 'base64url')}`;
}

function context(request: unknown): never {
  return {
    switchToHttp: () => ({ getRequest: () => request })
  } as never;
}

describe('corporate proxy guard', () => {
  const trusted = generateKeyPairSync('rsa', {
    modulusLength: 2048,
    publicKeyEncoding: { type: 'spki', format: 'pem' },
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' }
  });
  const other = generateKeyPairSync('rsa', {
    modulusLength: 2048,
    publicKeyEncoding: { type: 'spki', format: 'pem' },
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' }
  });
  const guard = new ProxyAuthGuard(new ConfigService({
    proxy: { header: 'token', secret: publicKeyValue(trusted.publicKey) }
  }) as never);

  it('rejects an absent token', async () => {
    await expect(guard.canActivate(context({ headers: {} }))).rejects.toBeInstanceOf(
      FailedProxyAuthException
    );
  });

  it('rejects a malformed token', async () => {
    await expect(guard.canActivate(context({ headers: { token: 'malformed-token' } }))).rejects.toBeInstanceOf(
      FailedProxyAuthException
    );
  });

  it('rejects a token signed by another key', async () => {
    await expect(guard.canActivate(context({
      headers: { token: token(other.privateKey) }
    }))).rejects.toBeInstanceOf(FailedProxyAuthException);
  });

  it('accepts a token signed by the configured ephemeral key', async () => {
    await expect(guard.canActivate(context({
      headers: { token: token(trusted.privateKey) }
    }))).resolves.toBe(true);
  });
});

describe('corporate keys service with a controlled HTTP client', () => {
  const originalLog = Logger.log;
  const originalError = Logger.error;

  beforeEach(() => {
    Logger.log = vi.fn();
    Logger.error = vi.fn();
  });

  afterEach(() => {
    Logger.log = originalLog;
    Logger.error = originalError;
  });

  function createService(get: ReturnType<typeof vi.fn>) {
    const config = new ConfigService({
      security: {
        header: 'x-id-acceso',
        version: '/v1',
        keyPath: '/aplicaciones/llaves',
        url: 'https://synthetic-security.invalid',
        prefix: '/seguridad'
      },
      proxy: { header: 'token' }
    });
    const http = { get };
    return {
      service: new KeysService(config, http as never, {} as never),
      http
    };
  }

  it('resolves keys from a controlled successful response', async () => {
    const get = vi.fn(() => of({
      data: {
        resultado: {
          accesoPrivado: 'synthetic-private-key',
          accesoPublico: 'synthetic-public-key',
          accesoSimetrico: 'synthetic-symmetric-key',
          codigoAutentificacionHash: 'synthetic-hmac-key',
          idAcceso: 'synthetic-access'
        }
      }
    }));
    const { service, http } = createService(get);

    await expect(service.getKeys({
      headers: {
        'x-id-acceso': 'synthetic-access',
        token: 'synthetic-token'
      }
    } as never, true)).resolves.toMatchObject({
      privateKey: 'synthetic-private-key',
      publicKey: 'synthetic-public-key',
      symmetricKey: 'synthetic-symmetric-key',
      hmacKey: 'synthetic-hmac-key',
      accessId: 'synthetic-access'
    });
    expect(http.get).toHaveBeenCalledWith(
      '/seguridad/v1/aplicaciones/llaves/synthetic-access',
      expect.objectContaining({
        baseURL: 'https://synthetic-security.invalid'
      })
    );
  });

  it('rejects a rejected security response without bypass', async () => {
    const get = vi.fn(() => throwError(() => new Error('synthetic-rejected-response')));
    const { service } = createService(get);

    await expect(service.getKeys({
      headers: { 'x-id-acceso': 'synthetic-rejected-access', token: 'synthetic-token' }
    } as never, true)).rejects.toBeInstanceOf(UnauthorizedCustomException);
  });

  it.each([
    ['timeout', new Error('synthetic-timeout')],
    ['network error', new Error('synthetic-network-error')]
  ])('maps %s to an unauthorized failure', async (_label, failure) => {
    const get = vi.fn(() => throwError(() => failure));
    const { service } = createService(get);

    await expect(service.getKeys({
      headers: { 'x-id-acceso': 'synthetic-access', token: 'synthetic-token' }
    } as never, true)).rejects.toBeInstanceOf(UnauthorizedCustomException);
  });

  it('rejects a missing access header before calling the security service', async () => {
    const get = vi.fn();
    const { service } = createService(get);

    await expect(service.getKeys({
      headers: { token: 'synthetic-token' }
    } as never, true)).rejects.toBeInstanceOf(UnauthorizedCustomException);
    expect(get).not.toHaveBeenCalled();
  });
});
