import { Injectable } from '@nestjs/common';

export interface CatalogMetric {
  operation: string;
  status: number;
  durationMs: number;
  requestId?: string;
  idCorrelacion?: string;
  traceId?: string;
  outcome: 'success' | 'error' | 'timeout' | 'compensation' | 'parity-difference' | 'fallback';
  retries?: number;
}

export type CoordinationMetricName =
  | 'audit_coordination_pending'
  | 'audit_coordination_reconciliations'
  | 'audit_coordination_inconsistencies'
  | 'audit_coordination_expirations'
  | 'audit_coordination_timeouts'
  | 'audit_coordination_oldest_age_ms';

export interface CoordinationMetric {
  readonly name: CoordinationMetricName;
  readonly service: string;
  readonly module: string;
  readonly action: string;
  readonly state: string;
  readonly value: number;
  readonly requestId?: string;
  readonly traceId?: string;
  readonly idCorrelacion?: string;
}

@Injectable()
export class MetricsSink {
  private readonly events: CatalogMetric[] = [];
  private readonly coordinationEvents: CoordinationMetric[] = [];
  record(metric: CatalogMetric): void { this.events.push({ ...metric }); }
  snapshot(): readonly CatalogMetric[] { return [...this.events]; }
  recordCoordination(metric: CoordinationMetric): void {
    this.coordinationEvents.push({ ...metric });
  }
  coordinationSnapshot(): readonly CoordinationMetric[] {
    return [...this.coordinationEvents];
  }
}
