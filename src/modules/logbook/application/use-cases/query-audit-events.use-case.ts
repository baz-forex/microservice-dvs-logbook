import type { AuditEvent } from '../../domain/audit-event';
import type { AuditEventFilter, AuditEventQueryPort } from '../ports';
import type { AuditEventSummary, AuditQueryResult } from '../results';
import { InvalidAuditQueryError } from './audit-use-case-errors';

export class QueryAuditEventsUseCase {
  constructor(private readonly query: AuditEventQueryPort) {}

  async execute(filter: AuditEventFilter): Promise<AuditQueryResult<readonly AuditEventSummary[]>> {
    const normalizedFilter = validateFilter(filter);
    const events = await this.query.findByFilters(normalizedFilter);
    if (events.length === 0) return { status: 404 };

    return {
      status: 200,
      result: events.map(toSummary)
    };
  }
}

function validateFilter(filter: AuditEventFilter): AuditEventFilter {
  if (!filter || typeof filter.moduleId !== 'string' || filter.moduleId.trim().length === 0) {
    throw new InvalidAuditQueryError('moduleId is required');
  }
  if (/[.$]/u.test(filter.moduleId)) {
    throw new InvalidAuditQueryError('moduleId contains prohibited query syntax');
  }
  if (filter.startDate !== undefined && !isDateFilter(filter.startDate)) {
    throw new InvalidAuditQueryError('startDate is invalid');
  }
  if (filter.endDate !== undefined && !isDateFilter(filter.endDate)) {
    throw new InvalidAuditQueryError('endDate is invalid');
  }
  if (
    (filter.startDate === undefined) !== (filter.endDate === undefined)
  ) {
    throw new InvalidAuditQueryError('startDate and endDate must be provided together');
  }
  if (filter.userId !== undefined && /[.$]/u.test(filter.userId)) {
    throw new InvalidAuditQueryError('userId contains prohibited query syntax');
  }

  return {
    moduleId: filter.moduleId.trim(),
    ...(filter.startDate?.trim() ? { startDate: filter.startDate.trim() } : {}),
    ...(filter.endDate?.trim() ? { endDate: filter.endDate.trim() } : {}),
    ...(filter.userId?.trim() ? { userId: filter.userId.trim() } : {})
  };
}

function isDateFilter(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/u.test(value.trim());
}

function toSummary(event: AuditEvent): AuditEventSummary {
  if (!event.id) throw new Error('Persisted audit event identifier is required');
  return {
    id: event.id,
    moduleId: event.moduleId,
    identity: event.identity,
    action: event.action,
    description: event.description,
    hasDetails: event.hasDetails
  };
}
