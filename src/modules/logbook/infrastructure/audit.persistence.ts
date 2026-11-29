import type { Collection, Document, Filter } from 'mongodb';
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
  return {
    idModulo: filter.moduleId,
    ...(filter.userId === undefined ? {} : { idUsuario: filter.userId }),
    ...((filter.startDate === undefined && filter.endDate === undefined)
      ? {}
      : {
        _id: {
          ...(filter.startDate === undefined ? {} : { $gte: filter.startDate }),
          ...(filter.endDate === undefined ? {} : { $lte: filter.endDate })
        }
      })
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
    const document = await this.collection.findOne({ _id: id });
    return document === null ? undefined : fromAuditEventDocument(document);
  }
}

function isDuplicateKeyError(error: unknown): boolean {
  return typeof error === 'object'
    && error !== null
    && 'code' in error
    && error.code === 11000;
}
