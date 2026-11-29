import type { AuditEvent } from '../../domain/audit-event';
import type { AuditEventLookupPort } from '../ports';
import type { AuditQueryResult } from '../results';
import { InvalidAuditQueryError } from './audit-use-case-errors';

export class GetAuditEventUseCase {
  constructor(private readonly lookup: AuditEventLookupPort) {}

  async execute(id: string): Promise<AuditQueryResult<AuditEvent>> {
    if (typeof id !== 'string' || id.trim().length === 0 || /[.$]/u.test(id)) {
      throw new InvalidAuditQueryError('id is invalid');
    }

    const event = await this.lookup.findById(id.trim());
    return event === undefined
      ? { status: 404 }
      : { status: 200, result: event };
  }
}
