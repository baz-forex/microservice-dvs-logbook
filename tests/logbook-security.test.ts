import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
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
  it('authenticates before reading or authorizing the consumer header', async () => {
    const callOrder: string[] = [];
    const request = {
      header: vi.fn(() => {
        callOrder.push('header');
        return 'synthetic-logbook-consumer';
      })
    };
    const proxyAuthGuard = {
      canActivate: vi.fn(async () => {
        callOrder.push('proxy');
        return true;
      })
    };
    const authorization = {
      authorize: vi.fn(async () => {
        callOrder.push('authorization');
        return { consumerId: 'synthetic-logbook-consumer' };
      })
    };
    const guard = new AuditConsumerGuard(proxyAuthGuard as never, authorization);

    await expect(guard.canActivate(createContext(request))).resolves.toBe(true);

    expect(callOrder).toEqual(['proxy', 'header', 'authorization']);
    expect(authorization.authorize).toHaveBeenCalledWith({
      candidateConsumerId: 'synthetic-logbook-consumer'
    });
    expect(request).toMatchObject({
      auditPrincipal: { consumerId: 'synthetic-logbook-consumer' }
    });
  });

  it('preserves proxy authentication failures and ignores the consumer header', async () => {
    const proxyFailure = new UnauthorizedException('Acceso denegado.');
    const proxyAuthGuard = {
      canActivate: vi.fn().mockRejectedValue(proxyFailure)
    };
    const authorization = { authorize: vi.fn() };
    const request = {
      header: vi.fn().mockReturnValue('synthetic-untrusted-consumer')
    };
    const guard = new AuditConsumerGuard(proxyAuthGuard as never, authorization);

    await expect(guard.canActivate(createContext(request))).rejects.toBe(proxyFailure);

    expect(request.header).not.toHaveBeenCalled();
    expect(authorization.authorize).not.toHaveBeenCalled();
  });

  it('returns false without reading the header when proxy authentication denies access', async () => {
    const proxyAuthGuard = {
      canActivate: vi.fn().mockResolvedValue(false)
    };
    const authorization = { authorize: vi.fn() };
    const request = {
      header: vi.fn().mockReturnValue('synthetic-untrusted-consumer')
    };
    const guard = new AuditConsumerGuard(proxyAuthGuard as never, authorization);

    await expect(guard.canActivate(createContext(request))).resolves.toBe(false);

    expect(request.header).not.toHaveBeenCalled();
    expect(authorization.authorize).not.toHaveBeenCalled();
  });

  it('maps authorization failures to 403 without invoking the protected use case', async () => {
    const proxyAuthGuard = {
      canActivate: vi.fn().mockResolvedValue(true)
    };
    const authorization = {
      authorize: vi.fn().mockRejectedValue(new Error('internal authorization detail'))
    };
    const registerAuditEventUseCase = { execute: vi.fn() };
    const request = {
      header: vi.fn().mockReturnValue('synthetic-unregistered-consumer')
    };
    const guard = new AuditConsumerGuard(proxyAuthGuard as never, authorization);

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
});

describe('corporate audit consumer authorization', () => {
  const authorization = new CorporateAuditConsumerAuthorization([
    'synthetic-logbook-consumer'
  ]);

  it('builds the technical principal for an allowed consumer', async () => {
    await expect(authorization.authorize({
      candidateConsumerId: 'synthetic-logbook-consumer'
    })).resolves.toEqual({
      consumerId: 'synthetic-logbook-consumer'
    });
  });

  it('rejects a missing consumer header', async () => {
    await expect(authorization.authorize({
      candidateConsumerId: undefined
    })).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('rejects a consumer that is not in the allowlist', async () => {
    await expect(authorization.authorize({
      candidateConsumerId: 'synthetic-unregistered-consumer'
    })).rejects.toBeInstanceOf(ForbiddenException);
  });
});
