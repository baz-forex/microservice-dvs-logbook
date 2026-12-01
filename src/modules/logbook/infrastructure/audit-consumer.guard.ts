import { CanActivate, ExecutionContext, ForbiddenException, Inject, Injectable } from '@nestjs/common';
import { ProxyAuthGuard } from '@gs/proxy';
import type { Request } from 'express';
import type {
  AuditAuthorizationContext,
  AuditConsumerAuthorizationPort,
  AuditConsumerPrincipal
} from '../application/ports';
import { AUDIT_CONSUMER_AUTHORIZATION, AUDIT_PRINCIPAL_REQUEST_KEY } from '../tokens';

export type AuditRequest = Request & {
  auditPrincipal?: AuditConsumerPrincipal;
};

@Injectable()
export class AuditConsumerGuard implements CanActivate {
  constructor(
    @Inject(ProxyAuthGuard) private readonly proxyAuthGuard: ProxyAuthGuard,
    @Inject(AUDIT_CONSUMER_AUTHORIZATION)
    private readonly authorization: AuditConsumerAuthorizationPort
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const authenticated = await this.proxyAuthGuard.canActivate(context);
    if (!authenticated) return false;

    const request = context.switchToHttp().getRequest<AuditRequest>();
    try {
      const principal = await this.authorization.authorize({
        candidateConsumerId: request.header('consumerId')
      });
      request.auditPrincipal = principal;
      request[AUDIT_PRINCIPAL_REQUEST_KEY] = principal;
      return true;
    } catch {
      throw new ForbiddenException('Acceso denegado.');
    }
  }
}

@Injectable()
export class CorporateAuditConsumerAuthorization implements AuditConsumerAuthorizationPort {
  private readonly allowedConsumers: ReadonlySet<string>;

  constructor(allowedConsumers: readonly string[] = []) {
    this.allowedConsumers = new Set(allowedConsumers);
  }

  async authorize(context: AuditAuthorizationContext): Promise<AuditConsumerPrincipal> {
    const consumerId = context.candidateConsumerId;
    if (consumerId && this.allowedConsumers.has(consumerId)) return { consumerId };
    throw new ForbiddenException('Acceso denegado.');
  }
}
