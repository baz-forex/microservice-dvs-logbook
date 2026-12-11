import type { LoggerService } from '@nestjs/common';
import type { AuditLoggerPort } from '../application/ports';
import { sanitizeOperationalMetadata } from '../../../common/log-sanitizer';

export class CorporateAuditLoggerAdapter implements AuditLoggerPort {
  constructor(private readonly logger: LoggerService) {}

  info(event: string, metadata: Readonly<Record<string, unknown>>): void {
    this.logger.log(serializeLog(event, metadata));
  }

  error(event: string, metadata: Readonly<Record<string, unknown>>): void {
    this.logger.error(serializeLog(event, metadata));
  }
}

function serializeLog(event: string, metadata: Readonly<Record<string, unknown>>): string {
  return JSON.stringify({
    component: 'logbook',
    event: event.slice(0, 128),
    ...sanitizeOperationalMetadata(metadata)
  });
}
