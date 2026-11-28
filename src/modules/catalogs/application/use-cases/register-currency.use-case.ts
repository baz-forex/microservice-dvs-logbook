import { Inject, Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { badRequest, internalError } from '../../../../common/errors';
import { createCurrency, validateCurrencyInput } from '../../domain/currency-factory';
import type { AuditPort, CatalogRepository, OperationJournal, ReferencePropagationPort } from '../../domain/ports';
import type { OperationContext } from '../../domain/models';
import { AUDIT_PORT, CATALOG_REPOSITORY, OPERATION_JOURNAL, REGIONS_PORT, SEGMENTS_PORT } from '../../tokens';
import type { UseCaseResult } from './use-case-result';

@Injectable()
export class RegisterCurrencyUseCase {
  constructor(
    @Inject(CATALOG_REPOSITORY) private readonly repository: CatalogRepository,
    @Inject(AUDIT_PORT) private readonly audit: AuditPort,
    @Inject(REGIONS_PORT) private readonly regions: ReferencePropagationPort,
    @Inject(SEGMENTS_PORT) private readonly segments: ReferencePropagationPort,
    @Inject(OPERATION_JOURNAL) private readonly journal: OperationJournal
  ) {}

  async execute(id: unknown, descripcion: unknown, requestContext: Partial<OperationContext>, _activo?: unknown): Promise<UseCaseResult<undefined>> {
    const errors = validateCurrencyInput(id, descripcion);
    if (errors.length || typeof descripcion !== 'string') throw badRequest(errors.length ? errors : ['descripcion: Requerido']);
    const currencyId = id as string;
    const description = descripcion as string;
    const context: OperationContext = {
      correlationId: requestContext.correlationId || randomUUID(),
      folio: requestContext.folio || randomUUID()
    };
    this.journal.record(context, 'validation', 'completed');
    this.journal.record(context, 'duplicate-check', 'started');
    if (await this.repository.findCurrency(currencyId)) {
      this.journal.record(context, 'duplicate-check', 'failed', 'duplicate');
      throw badRequest(['Ya existe un limite de divisa igual.']);
    }
    this.journal.record(context, 'duplicate-check', 'completed');
    let inserted = false;
    try {
      this.journal.record(context, 'bitacora', 'started');
      const auditId = await this.audit.register('REGISTRAR', `Registro del limites de divisas ${id}`, context);
      this.journal.record(context, 'bitacora', 'completed');
      const currency = createCurrency(currencyId, description, auditId);
      this.journal.record(context, 'insert', 'started');
      inserted = await this.repository.createCurrency(currency, context);
      if (!inserted) throw badRequest(['Ya existe un limite de divisa igual.']);
      this.journal.record(context, 'insert', 'completed');
      this.journal.record(context, 'regions', 'started');
      const region = await this.regions.addCurrency(currency, context);
      if (!region.matched) throw internalError(['No fue posible registrar la divisa en las regiones.']);
      this.journal.record(context, 'regions', 'completed');
      this.journal.record(context, 'segments', 'started');
      const segment = await this.segments.addCurrency(currency, context);
      if (!segment.matched) throw internalError(['No fue posible registrar la divisa en los segmentos.']);
      this.journal.record(context, 'segments', 'completed');
      return {};
    } catch (error) {
      this.journal.record(context, 'failure', 'failed', error instanceof Error ? error.message : 'unknown');
      if (inserted) {
        this.journal.record(context, 'compensation', 'started');
        await this.repository.compensateCurrency(currencyId, context);
        this.journal.record(context, 'compensation', 'completed');
      }
      if (error instanceof Error && error.name === 'CatalogsError') throw error;
      throw internalError(['No fue posible registrar el limite de divisa.']);
    }
  }
}
