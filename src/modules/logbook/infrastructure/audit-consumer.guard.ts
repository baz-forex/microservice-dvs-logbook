import { CanActivate, ExecutionContext, ForbiddenException, Inject, Injectable } from '@nestjs/common';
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
    @Inject(AUDIT_CONSUMER_AUTHORIZATION)
    private readonly authorization: AuditConsumerAuthorizationPort
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuditRequest>();
    try {
      const principal = await this.authorization.authorize({
        candidateIdConsumidor: request.header('x-id-consumidor')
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
    const idConsumidor = context.candidateIdConsumidor;
    if (idConsumidor && this.allowedConsumers.has(idConsumidor)) return { idConsumidor };
    throw new ForbiddenException('Acceso denegado.');
  }
}
