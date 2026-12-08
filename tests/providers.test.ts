import 'reflect-metadata';
import { APP_FILTER, APP_INTERCEPTOR } from '@nestjs/core';
import { Reflector } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import { firstValueFrom, of } from 'rxjs';
import { AllExceptionsFilter } from '../src/common/all-exceptions.filter';
import { CacheService } from '../src/common/cache.service';
import { ResponseInterceptor } from '../src/common/response.interceptor';
import {
  AllExceptionsFilterProvider,
  ResponseInterceptorProvider,
  SerializerInterceptorProvider
} from '../src/common/providers';
import { SerializerInterceptor } from '../src/common/serializer.interceptor';

describe('transversal providers', () => {
  it('registers global filter and interceptors with Nest tokens', () => {
    expect(AllExceptionsFilterProvider).toEqual({
      provide: APP_FILTER,
      useClass: AllExceptionsFilter
    });
    expect(ResponseInterceptorProvider).toEqual({
      provide: APP_INTERCEPTOR,
      useClass: ResponseInterceptor
    });
    expect(SerializerInterceptorProvider).toEqual({
      provide: APP_INTERCEPTOR,
      useClass: SerializerInterceptor
    });
  });

  it('stores, retrieves and deletes values from the local cache', () => {
    const cache = new CacheService();

    cache.set('catalog', { code: 'USD' });
    expect(cache.get<{ code: string }>('catalog')).toEqual({ code: 'USD' });

    cache.del('catalog');
    expect(cache.get('catalog')).toBeUndefined();
    expect((cache as any).cache.options.stdTTL).toBe(100);
    expect((cache as any).cache.options.checkperiod).toBe(120);
  });

  it('does not return values after their configured ttl', async () => {
    const cache = new CacheService();
    (cache as any).cache.set('temporary', 'value', 0.01);

    await new Promise(resolve => setTimeout(resolve, 30));

    expect(cache.get('temporary')).toBeUndefined();
  });

  it.each([
    ['zero', 0],
    ['false', false],
    ['empty', '']
  ])('keeps falsy result %s in the success envelope', async (key, value) => {
    const interceptor = new ResponseInterceptor();
    const context = {
      switchToHttp: () => ({
        getRequest: () => ({
          header: (name: string) => name === 'x-id-correlacion' && key === 'zero'
            ? 'correlation-zero'
            : undefined
        })
      })
    };

    await expect(firstValueFrom(interceptor.intercept(
      context as never,
      { handle: () => of(value) }
    ))).resolves.toMatchObject({
      mensaje: 'Operación exitosa.',
      folio: key === 'zero' ? 'correlation-zero' : expect.any(String),
      resultado: value
    });
  });

  it('does not nest an existing Portal-Divisas envelope', async () => {
    const existing = {
      mensaje: 'Operación exitosa.',
      folio: 'existing-folio',
      resultado: { id: 'USD' }
    };
    const context = {
      switchToHttp: () => ({ getRequest: () => ({ header: () => undefined }) })
    };

    await expect(firstValueFrom(new ResponseInterceptor().intercept(
      context as never,
      { handle: () => of(existing) }
    ))).resolves.toBe(existing);
  });

  it('does not nest an existing successful envelope without codigo', async () => {
    const existing = {
      mensaje: 'Operación exitosa.',
      folio: 'existing-folio',
      resultado: { id: 'USD' }
    };
    const context = {
      switchToHttp: () => ({ getRequest: () => ({ header: () => undefined }) })
    };

    await expect(firstValueFrom(new ResponseInterceptor().intercept(
      context as never,
      { handle: () => of(existing) }
    ))).resolves.toBe(existing);
  });

  it('delegates configured serializer options to ClassSerializerInterceptor', async () => {
    const config = new ConfigService({
      serializer: {
        excludePrefixes: ['_'],
        enableCircularCheck: true,
        excludeExtraneousValues: true,
        exposeDefaultValues: true
      }
    });
    const interceptor = new SerializerInterceptor(new Reflector(), config);
    const context = {
      getHandler: () => function handler() {},
      getClass: () => class TestController {}
    };

    const result = await firstValueFrom(interceptor.intercept(
      context as never,
      { handle: () => of({ publicValue: 'visible', _privateValue: 'hidden' }) }
    ));

    expect(result).toEqual({ publicValue: 'visible' });
  });
});
