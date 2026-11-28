import { Injectable } from '@nestjs/common';
import type { Currency, OperationContext } from '../domain/models';
import type { AuditPort, ReferencePropagationPort } from '../domain/ports';
import { internalError } from '../../../common/errors';

export interface DependencyResponse {
  matched: boolean;
  stage: string;
  partial?: boolean;
}

export interface CorporateDependencyClient {
  call(path: string, payload: unknown, context: OperationContext): Promise<DependencyResponse>;
}

@Injectable()
export class BitacoraAdapter implements AuditPort {
  constructor(private readonly client?: CorporateDependencyClient) {}
  async register(action: 'REGISTRAR', description: string, context: OperationContext): Promise<string> {
    if (!this.client) return `synthetic-${context.folio}`;
    const result = await this.client.call('/bitacora', { action, description }, context);
    if (!result.matched || result.partial) throw internalError(['No fue posible registrar la operación en Bitácora.']);
    return context.folio;
  }
}

@Injectable()
export class RegionsAdapter implements ReferencePropagationPort {
  constructor(private readonly client?: CorporateDependencyClient) {}
  async addCurrency(currency: Currency, context: OperationContext): Promise<DependencyResponse> {
    if (!this.client) return { matched: true, stage: 'regions' };
    return this.client.call('/regiones/divisas', currency, context);
  }
}

@Injectable()
export class SegmentsAdapter implements ReferencePropagationPort {
  constructor(private readonly client?: CorporateDependencyClient) {}
  async addCurrency(currency: Currency, context: OperationContext): Promise<DependencyResponse> {
    if (!this.client) return { matched: true, stage: 'segments' };
    return this.client.call('/segmentos/divisas', currency, context);
  }
}
