import { ObjectId, type Collection, type Document, type Filter } from 'mongodb';
import type {
  AuditEventFilter,
  AuditEventPersistencePort
} from '../application/ports';
import { DuplicateAuditEventError } from '../application/use-cases/audit-use-case-errors';
import type { AuditEvent } from '../domain/audit-event';
import {
  fromAuditEventDocument,
  toAuditEventDocument,
  type AuditEventInsertDocument,
  type AuditEventDocument
} from './audit-event.mapper';

export type AuditCollection = Collection<(AuditEventDocument | AuditEventInsertDocument) & Document>;
export type AuditFilter = Filter<AuditEventDocument & Document>;

export function buildAuditFilter(filter: AuditEventFilter): AuditFilter {
  const idFilter: {
    $type: 'objectId';
    $gte?: ObjectId;
    $lt?: ObjectId;
  } = { $type: 'objectId' };

  if (filter.startDate !== undefined) {
    idFilter.$gte = objectIdAtUtcStartOfDay(filter.startDate);
  }
  if (filter.endDate !== undefined) {
    idFilter.$lt = objectIdAtUtcStartOfDay(addUtcDay(filter.endDate));
  }

  return {
    idModulo: filter.moduleId,
    ...(filter.userId === undefined ? {} : { idUsuario: filter.userId }),
    idConsumidor: { $exists: true },
    idCorrelacion: { $exists: true },
    _id: idFilter
  };
}

export const AUDIT_DESCENDING_ID_SORT = { _id: -1 } as const;

export class AuditPersistenceOperations
  implements AuditEventPersistencePort {
  constructor(private readonly collection: AuditCollection) {}

  async ensureIdempotencyIndex(): Promise<void> {
    await this.collection.createIndex(
      { idConsumidor: 1, claveIdempotencia: 1 },
      {
        unique: true,
        name: 'ux_bitacora_id_consumidor_idempotency',
        partialFilterExpression: {
          idConsumidor: { $exists: true },
          claveIdempotencia: { $exists: true }
        }
      }
    );
  }

  async register(event: AuditEvent, context: { readonly idConsumidor: string }): Promise<string> {
    try {
      const result = await this.collection.insertOne(
        toAuditEventDocument(event, context) as AuditEventInsertDocument & Document
      );
      return result.insertedId.toHexString();
    } catch (error) {
      if (isDuplicateKeyError(error)) throw new DuplicateAuditEventError();
      throw error;
    }
  }

  async findByFilters(filter: AuditEventFilter): Promise<readonly AuditEvent[]> {
    const documents = await this.collection
      .find(buildAuditFilter(filter))
      .sort(AUDIT_DESCENDING_ID_SORT)
      .toArray();
    return documents.map(document => fromAuditEventDocument(document));
  }

  async findById(id: string): Promise<AuditEvent | undefined> {
    if (!/^[0-9a-f]{24}$/iu.test(id)) return undefined;
    const document = await this.collection.findOne({
      _id: ObjectId.createFromHexString(id),
      idConsumidor: { $exists: true },
      idCorrelacion: { $exists: true }
    });
    return document === null ? undefined : fromAuditEventDocument(document);
  }
}

function objectIdAtUtcStartOfDay(date: string): ObjectId {
  return ObjectId.createFromTime(Math.floor(Date.parse(`${date}T00:00:00.000Z`) / 1000));
}

function addUtcDay(date: string): string {
  const nextDay = new Date(`${date}T00:00:00.000Z`);
  nextDay.setUTCDate(nextDay.getUTCDate() + 1);
  return nextDay.toISOString().slice(0, 10);
}

function isDuplicateKeyError(error: unknown): boolean {
  if (typeof error !== 'object' || error === null || !('code' in error) || error.code !== 11000) {
    return false;
  }
  if ('keyPattern' in error && typeof error.keyPattern === 'object' && error.keyPattern !== null) {
    return 'idConsumidor' in error.keyPattern && 'claveIdempotencia' in error.keyPattern;
  }
  if ('indexName' in error && typeof error.indexName === 'string') {
    return error.indexName === 'ux_bitacora_id_consumidor_idempotency';
  }
  return false;
}
