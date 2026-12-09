import {
  type Collection,
  type Document,
  type Filter,
  ObjectId
} from 'mongodb';
import type {
  CoordinationConfirmationResult,
  CoordinationCreateResult,
  CoordinationRepository,
  CoordinationTransitionResult
} from '../application/coordination-ports';
import {
  CoordinationNotFoundError,
  CoordinationStateConflictError
} from '../application/use-cases/coordination-use-case-errors';
import type {
  AuditCoordinationOperation,
  AuditCoordinationState
} from '../domain/audit-coordination';
import type { AuditEvent } from '../domain/audit-event';
import {
  COORDINATION_UNIQUE_INDEX,
  fromAuditCoordinationDocument,
  toAuditCoordinationDocument,
  type AuditCoordinationDocument,
  type AuditCoordinationInsertDocument
} from './audit-coordination.mapper';
import {
  toAuditEventDocument,
  type AuditEventDocument,
  type AuditEventInsertDocument
} from './audit-event.mapper';

export type CoordinationCollection = Collection<(AuditCoordinationDocument | AuditCoordinationInsertDocument) & Document>;
export type HistoricalAuditCollection = Collection<(AuditEventDocument | AuditEventInsertDocument) & Document>;

export class AuditCoordinationPersistenceOperations implements CoordinationRepository {
  constructor(
    private readonly collection: CoordinationCollection,
    private readonly historicalCollection: HistoricalAuditCollection
  ) {}

  async createOrGet(operation: AuditCoordinationOperation): Promise<CoordinationCreateResult> {
    try {
      await this.collection.insertOne(toAuditCoordinationDocument(operation) as AuditCoordinationInsertDocument & Document);
      return { operation, created: true };
    } catch (error) {
      if (!isCoordinationDuplicate(error)) throw error;
      const existing = await this.findByKey(operation.consumerId, operation.idempotencyKey);
      if (!existing) throw error;
      return { operation: existing, created: false };
    }
  }

  async findByKey(
    consumerId: string,
    idempotencyKey: string
  ): Promise<AuditCoordinationOperation | undefined> {
    const document = await this.collection.findOne({
      idConsumidor: consumerId,
      claveIdempotencia: idempotencyKey
    } as Filter<AuditCoordinationDocument & Document>);
    return document === null ? undefined : fromAuditCoordinationDocument(document);
  }

  async transition(
    operation: AuditCoordinationOperation,
    expectedState: AuditCoordinationState
  ): Promise<CoordinationTransitionResult> {
    const result = await this.collection.updateOne(
      {
        idConsumidor: operation.consumerId,
        claveIdempotencia: operation.idempotencyKey,
        estadoAuditoria: expectedState
      } as Filter<AuditCoordinationDocument & Document>,
      {
        $set: toAuditCoordinationDocument(operation)
      }
    );
    if (result.matchedCount === 0) {
      const current = await this.findByKey(operation.consumerId, operation.idempotencyKey);
      if (!current) throw new CoordinationNotFoundError();
      return { operation: current, changed: false };
    }
    return { operation, changed: true };
  }

  async confirmAndCreateEvent(
    operation: AuditCoordinationOperation,
    expectedState: AuditCoordinationState,
    event: AuditEvent
  ): Promise<CoordinationConfirmationResult> {
    const current = await this.findByKey(operation.consumerId, operation.idempotencyKey);
    if (!current) throw new CoordinationNotFoundError();
    if (current.state === 'CONFIRMADA' && current.auditEventId) {
      return { operation: current, auditEventId: current.auditEventId, eventCreated: false };
    }
    if (current.state !== expectedState) throw new CoordinationStateConflictError();

    let auditEventId = current.auditEventId;
    let eventCreated = false;
    if (!auditEventId) {
      try {
        const inserted = await this.historicalCollection.insertOne(
          toAuditEventDocument(event, { idConsumidor: operation.consumerId }) as AuditEventInsertDocument & Document
        );
        auditEventId = inserted.insertedId instanceof ObjectId
          ? inserted.insertedId.toHexString()
          : String(inserted.insertedId);
        eventCreated = true;
      } catch (error) {
        if (!isHistoricalDuplicate(error)) throw error;
        const existing = await this.historicalCollection.findOne({
          idConsumidor: operation.consumerId,
          claveIdempotencia: operation.idempotencyKey
        } as Filter<AuditEventDocument & Document>);
        if (!existing || !(existing._id instanceof ObjectId)) throw error;
        auditEventId = existing._id.toHexString();
      }
    }
    const confirmed = operation.withAuditEventId(auditEventId!).confirm(
      operation.updatedAt,
      undefined
    );
    const update = await this.collection.updateOne(
      {
        idConsumidor: operation.consumerId,
        claveIdempotencia: operation.idempotencyKey,
        estadoAuditoria: expectedState
      } as Filter<AuditCoordinationDocument & Document>,
      { $set: toAuditCoordinationDocument(confirmed) }
    );
    if (update.matchedCount === 0) {
      const latest = await this.findByKey(operation.consumerId, operation.idempotencyKey);
      if (latest?.state === 'CONFIRMADA' && latest.auditEventId) {
        return { operation: latest, auditEventId: latest.auditEventId, eventCreated: false };
      }
      throw new CoordinationStateConflictError();
    }
    return { operation: confirmed, auditEventId: auditEventId!, eventCreated };
  }

  async ensureUniqueIndex(): Promise<void> {
    await this.collection.createIndex(COORDINATION_UNIQUE_INDEX.key, {
      unique: COORDINATION_UNIQUE_INDEX.unique,
      name: COORDINATION_UNIQUE_INDEX.name
    });
  }
}

function isCoordinationDuplicate(error: unknown): boolean {
  return hasDuplicateCode(error) && (
    hasKeyPattern(error, 'idConsumidor', 'claveIdempotencia')
    || ('indexName' in (error as object) && (error as { indexName?: unknown }).indexName === COORDINATION_UNIQUE_INDEX.name)
  );
}

function isHistoricalDuplicate(error: unknown): boolean {
  return hasDuplicateCode(error) && hasKeyPattern(error, 'idConsumidor', 'claveIdempotencia');
}

function hasDuplicateCode(error: unknown): error is { code: number } {
  return typeof error === 'object' && error !== null && 'code' in error && error.code === 11000;
}

function hasKeyPattern(error: object, ...keys: string[]): boolean {
  const pattern = 'keyPattern' in error ? (error as { keyPattern?: unknown }).keyPattern : undefined;
  if (!pattern || typeof pattern !== 'object') return false;
  return keys.every(key => key in pattern);
}
