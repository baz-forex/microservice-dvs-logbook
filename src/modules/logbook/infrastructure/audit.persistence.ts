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
  type AuditEventDocument
} from './audit-event.mapper';

export type AuditCollection = Collection<AuditEventDocument & Document>;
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
    _id: idFilter
  };
}

export const AUDIT_DESCENDING_ID_SORT = { _id: -1 } as const;

export class AuditPersistenceOperations
  implements AuditEventPersistencePort {
  constructor(private readonly collection: AuditCollection) {}

  async register(event: AuditEvent): Promise<string> {
    try {
      await this.collection.insertOne(toAuditEventDocument(event) as AuditEventDocument & Document);
      return event.id;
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
      _id: ObjectId.createFromHexString(id)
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
  return typeof error === 'object'
    && error !== null
    && 'code' in error
    && error.code === 11000;
}
