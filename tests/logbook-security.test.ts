import { ForbiddenException } from '@nestjs/common';
import { KeysGuard } from '@gs/crypto';
import { ProxyAuthGuard } from '@gs/proxy';
import { Reflector } from '@nestjs/core';
import { LogbookController } from '../src/modules/logbook/presentation/logbook.controller';
import {
  AuditConsumerGuard,
  CorporateAuditConsumerAuthorization
} from '../src/modules/logbook/infrastructure/audit-consumer.guard';

function createContext(request: unknown): never {
  return {
    switchToHttp: () => ({ getRequest: () => request })
  } as never;
}

describe('logbook consumer security boundary', () => {
  it('authorizes the consumer header after the corporate guards', async () => {
    const request = {
      header: vi.fn(() => 'synthetic-logbook-consumer')
    };
    const authorization = {
      authorize: vi.fn(async () => ({ idConsumidor: 'synthetic-logbook-consumer' }))
    };
    const guard = new AuditConsumerGuard(authorization);

    await expect(guard.canActivate(createContext(request))).resolves.toBe(true);

    expect(authorization.authorize).toHaveBeenCalledWith({
        candidateIdConsumidor: 'synthetic-logbook-consumer'
    });
    expect(request).toMatchObject({
      auditPrincipal: { idConsumidor: 'synthetic-logbook-consumer' }
    });
  });

  it('maps authorization failures to 403 without invoking the protected use case', async () => {
    const authorization = {
      authorize: vi.fn().mockRejectedValue(new Error('internal authorization detail'))
    };
    const registerAuditEventUseCase = { execute: vi.fn() };
    const request = {
      header: vi.fn().mockReturnValue('synthetic-unregistered-consumer')
    };
    const guard = new AuditConsumerGuard(authorization);

    const guardedOperation = async (): Promise<void> => {
      if (await guard.canActivate(createContext(request))) {
        await registerAuditEventUseCase.execute();
      }
    };

    await expect(guardedOperation()).rejects.toEqual(
      new ForbiddenException('Acceso denegado.')
    );
    expect(registerAuditEventUseCase.execute).not.toHaveBeenCalled();
  });

  it('declares proxy authentication, access validation and consumer authorization per handler', () => {
    const handlers = [
      LogbookController.prototype.registerAuditEvent,
      LogbookController.prototype.queryAuditEvents,
      LogbookController.prototype.getAuditEvent
    ] as const;

    for (const handler of handlers) {
      expect(Reflect.getMetadata('__guards__', handler)).toEqual([
        KeysGuard,
        ProxyAuthGuard,
        AuditConsumerGuard
      ]);
      expect(Reflect.getMetadata('decryptionClass', handler)).toBeNull();
      expect(Reflect.getMetadata('encryptionClass', handler)).toBeNull();
    }
  });
});

describe('corporate audit consumer authorization', () => {
  const authorization = new CorporateAuditConsumerAuthorization([
    'synthetic-logbook-consumer'
  ]);

  it('builds the technical principal for an allowed consumer', async () => {
    await expect(authorization.authorize({
      candidateIdConsumidor: 'synthetic-logbook-consumer'
    })).resolves.toEqual({
      idConsumidor: 'synthetic-logbook-consumer'
    });
  });

  it('rejects a missing consumer header', async () => {
    await expect(authorization.authorize({
      candidateIdConsumidor: undefined
    })).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('rejects a consumer that is not in the allowlist', async () => {
    await expect(authorization.authorize({
      candidateIdConsumidor: 'synthetic-unregistered-consumer'
    })).rejects.toBeInstanceOf(ForbiddenException);
  });
});
