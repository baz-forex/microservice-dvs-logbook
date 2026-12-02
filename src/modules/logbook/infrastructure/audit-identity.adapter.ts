import { Injectable } from '@nestjs/common';
import type { AuditIdentityResolverPort, AuditIdentityContext } from '../application/ports';
import type { AuditIdentity } from '../domain/audit-event';

@Injectable()
export class ServiceAuditIdentityAdapter implements AuditIdentityResolverPort {
  async resolve(context: AuditIdentityContext): Promise<AuditIdentity> {
    if (!context.userId) throw new Error('Authenticated audit principal is required');
    return {
      userId: context.userId,
      ...(context.firstName === undefined ? {} : { firstName: context.firstName }),
      ...(context.paternalSurname === undefined ? {} : { paternalSurname: context.paternalSurname }),
      ...(context.maternalSurname === undefined ? {} : { maternalSurname: context.maternalSurname })
    };
  }
}
