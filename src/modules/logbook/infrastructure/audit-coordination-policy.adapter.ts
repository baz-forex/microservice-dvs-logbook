import { Injectable } from '@nestjs/common';
import type { AppConfig } from '../../../config/config';
import type { CoordinationPolicyPort } from '../application/coordination-ports';
import { LOGBOOK_CONFIG } from '../tokens';
import { Inject } from '@nestjs/common';

@Injectable()
export class AuditCoordinationPolicyAdapter implements CoordinationPolicyPort {
  constructor(@Inject(LOGBOOK_CONFIG) private readonly config: AppConfig) {}

  getReservationDurationMs(): number {
    return this.config.coordinationReservationMs;
  }

  isEnabled(): boolean {
    return this.config.coordinationEnabled;
  }
}

export class SystemCoordinationClock {
  now(): Date {
    return new Date();
  }
}
