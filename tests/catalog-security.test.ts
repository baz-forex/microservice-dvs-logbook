import 'reflect-metadata';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { EncryptionInterceptorV2, getEncryptionMethod } from '@gs/crypto';
import { firstValueFrom, of } from 'rxjs';
import { CatalogsController } from '../src/modules/catalogs/presentation/catalogs.controller';
import { CatalogRequestEncryption, CatalogResponseEncryption } from '../src/modules/catalogs/presentation/catalog-crypto.dto';
import { CatalogEncryptionInterceptor } from '../src/modules/catalogs/presentation/catalog-encryption.interceptor';
import { CorporateProxyGuard } from '../src/modules/catalogs/infrastructure/proxy.guard';
import { CorporateKeysGuard } from '../src/modules/catalogs/infrastructure/keys.guard';
import { FailedProxyAuthException } from '@gs/proxy';
import { UnauthorizedCustomException } from '@gs/errors';

describe('catalog security boundary', () => {
  it('keeps encryption metadata separate from the Portal-Divisas envelope', () => {
    const handler = CatalogsController.prototype.getCurrencies;

    expect(Reflect.getMetadata('decryptionClass', handler)).toBe(CatalogRequestEncryption);
    expect(Reflect.getMetadata('encryptionClass', handler)).toBe(CatalogResponseEncryption);
    expect(Reflect.getMetadata('design:type', CatalogRequestEncryption.prototype, 'id')).toBe(String);
    expect(Reflect.getMetadata('design:type', CatalogResponseEncryption.prototype, 'descripcion')).toBe(String);
  });

  it('keeps the controller guard before the route encryption guard', async () => {
    const controllerGuards = Reflect.getMetadata('__guards__', CatalogsController);
    const routeGuards = Reflect.getMetadata('__guards__', CatalogsController.prototype.getCurrencies);

    expect(controllerGuards).toEqual([CorporateProxyGuard]);
    expect(routeGuards).toEqual([CorporateKeysGuard]);

    const proxyAuthGuard = { canActivate: vi.fn().mockResolvedValue(true) };
    const guard = new CorporateProxyGuard(proxyAuthGuard as never, {
      nodeEnv: 'test',
      tokenHeader: 'token',
      accessHeader: 'x-id-acceso'
    } as never);
    const request = { header: vi.fn((name: string) => name === 'token' ? 'synthetic-token' : undefined) };

    await expect(guard.canActivate({
      switchToHttp: () => ({ getRequest: () => request })
    } as never)).resolves.toBe(true);
    expect(proxyAuthGuard.canActivate).toHaveBeenCalledTimes(1);
  });

  it('delegates non-synthetic proxy authentication without validating access locally', async () => {
    const proxyAuthGuard = { canActivate: vi.fn().mockResolvedValue(true) };
    const guard = new CorporateProxyGuard(proxyAuthGuard as never, {
      nodeEnv: 'development',
      tokenHeader: 'token',
      accessHeader: 'x-id-acceso'
    } as never);
    const request = { header: vi.fn().mockReturnValue(undefined) };

    await expect(guard.canActivate({
      switchToHttp: () => ({ getRequest: () => request })
    } as never)).resolves.toBe(true);
    expect(proxyAuthGuard.canActivate).toHaveBeenCalledTimes(1);
  });

  it('keeps the original proxy authentication exception for invalid access', async () => {
    const proxyFailure = new FailedProxyAuthException();
    const proxyAuthGuard = { canActivate: vi.fn().mockRejectedValue(proxyFailure) };
    const guard = new CorporateProxyGuard(proxyAuthGuard as never, {
      nodeEnv: 'development',
      tokenHeader: 'token',
      accessHeader: 'x-id-acceso'
    } as never);

    await expect(guard.canActivate({
      switchToHttp: () => ({ getRequest: () => ({ header: vi.fn().mockReturnValue('invalid-token') }) })
    } as never)).rejects.toBe(proxyFailure);
  });

  it('normalizes an untyped key-service failure without exposing its cause', async () => {
    const guard = new CorporateKeysGuard({
      getKeys: vi.fn().mockRejectedValue(new Error('internal network detail'))
    } as never);

    await expect(guard.canActivate({
      switchToHttp: () => ({ getRequest: () => ({}) })
    } as never)).rejects.toSatisfy((error: unknown) => {
      expect(error).toBeInstanceOf(UnauthorizedCustomException);
      expect((error as UnauthorizedCustomException).details).toEqual([
        'Ocurrió un error al consultar las llaves.'
      ]);
      expect((error as Error).message).not.toContain('internal network detail');
      return true;
    });
  });

  it('rejects incomplete key material before the controller boundary', async () => {
    const guard = new CorporateKeysGuard({
      getKeys: vi.fn().mockResolvedValue({
        privateKey: undefined,
        publicKey: 'public-key',
        symmetricKey: 'symmetric-key',
        hmacKey: 'hmac-key'
      })
    } as never);
    const request: Record<string, unknown> = {};

    await expect(guard.canActivate({
      switchToHttp: () => ({ getRequest: () => request })
    } as never)).rejects.toMatchObject({
      status: 401,
      details: ['Ocurrió un error al consultar las llaves.']
    });
  });

  it('decrypts request catalog values and encrypts only protected response values', async () => {
    const asymmetric = {
      encrypt: vi.fn((_key: string, value: string) => Buffer.from(`cipher:${value}`))
    };
    const symmetricGCM = {
      decrypt: vi.fn((_key: string, value: string, _hmac: string, key: string) => (
        key === 'activo' ? 'true' : `plain:${value}`
      ))
    };
    const interceptor = new CatalogEncryptionInterceptor(new EncryptionInterceptorV2(
      new Reflector(),
      asymmetric as never,
      {} as never,
      symmetricGCM as never,
      {} as never,
      new ConfigService({ pgp: { passphrase: '' } })
    ));
    const request = {
      body: {
        id: 'A'.repeat(44),
        descripcion: 'B'.repeat(44),
        activo: 'C'.repeat(44)
      },
      query: {},
      params: {},
      symmetricKey: 'synthetic-symmetric-key',
      hmacKey: 'synthetic-hmac-key'
    };
    const context = {
      getHandler: () => CatalogsController.prototype.getCurrencies,
      switchToHttp: () => ({ getRequest: () => request })
    };
    const next = {
      handle: () => of({
        codigo: '200.Portal-Divisas.200',
        mensaje: 'Operación exitosa.',
        folio: 'synthetic-folio',
        resultado: [{ id: 'USD', descripcion: 'Dólar', activo: false }]
      })
    };

    const result = await firstValueFrom(await interceptor.intercept(context as never, next));

    expect(request.body).toEqual({
      id: 'plain:' + 'A'.repeat(44),
      descripcion: 'plain:' + 'B'.repeat(44),
      activo: true
    });
    expect(result).toEqual({
      codigo: '200.Portal-Divisas.200',
      mensaje: 'Operación exitosa.',
      folio: 'synthetic-folio',
      resultado: [{
        id: Buffer.from('cipher:USD').toString('base64'),
        descripcion: Buffer.from('cipher:Dólar').toString('base64'),
        activo: false
      }]
    });
    expect(asymmetric.encrypt).toHaveBeenCalledTimes(2);
  });

  it('declares encryption methods only for protected catalog fields', () => {
    const request = new CatalogRequestEncryption();
    const response = new CatalogResponseEncryption();

    expect(getEncryptionMethod(request, 'id')).toBe('AES_GCM');
    expect(getEncryptionMethod(request, 'activo')).toBe('AES_GCM');
    expect(getEncryptionMethod(response, 'codigo')).toBeUndefined();
    expect(getEncryptionMethod(response, 'codigoDivisa')).toBe('RSA_OAEP');
  });

  it('keeps encryption metadata on all 14 catalog operations', () => {
    const handlers = [
      CatalogsController.prototype.getCountries,
      CatalogsController.prototype.getStates,
      CatalogsController.prototype.getCurrencies,
      CatalogsController.prototype.getIdentifications,
      CatalogsController.prototype.getQuoteStatus,
      CatalogsController.prototype.getOperationType,
      CatalogsController.prototype.getClientType,
      CatalogsController.prototype.getCampaignClientProfile,
      CatalogsController.prototype.getCampaignLimitType,
      CatalogsController.prototype.getCampaignAccumulatedType,
      CatalogsController.prototype.getCampaignStatus,
      CatalogsController.prototype.getAgeRanges,
      CatalogsController.prototype.updateCurrencyStatus,
      CatalogsController.prototype.registerCurrency,
    ] as const;

    expect(handlers).toHaveLength(14);
    for (const handler of handlers) {
      expect(Reflect.getMetadata('decryptionClass', handler)).toBe(CatalogRequestEncryption);
      expect(Reflect.getMetadata('encryptionClass', handler)).toBe(CatalogResponseEncryption);
    }
  });
});
