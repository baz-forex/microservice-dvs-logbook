import { Injectable } from '@nestjs/common';

export interface CatalogMetric {
  operation: string;
  status: number;
  durationMs: number;
  requestId?: string;
  correlationId?: string;
  traceId?: string;
  outcome: 'success' | 'error' | 'timeout' | 'compensation' | 'parity-difference' | 'fallback';
  retries?: number;
}

@Injectable()
export class MetricsSink {
  private readonly events: CatalogMetric[] = [];
  record(metric: CatalogMetric): void { this.events.push({ ...metric }); }
  snapshot(): readonly CatalogMetric[] { return [...this.events]; }
}
