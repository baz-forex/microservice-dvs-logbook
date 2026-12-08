import { ObjectId } from 'mongodb';
import { AuditEvent } from '../src/modules/logbook/domain/audit-event';
import {
  AUDIT_DESCENDING_ID_SORT,
  AuditPersistenceOperations,
  buildAuditFilter
} from '../src/modules/logbook/infrastructure/audit.persistence';
import type { AuditEventDocument } from '../src/modules/logbook/infrastructure/audit-event.mapper';
import { toAuditEventDocument } from '../src/modules/logbook/infrastructure/audit-event.mapper';
import { InMemoryAuditEventPersistenceAdapter } from '../src/modules/logbook/infrastructure/in-memory-audit.repository';

const event = AuditEvent.create({
  id: '65a160800000000000000001',
  moduleId: 'TEF/DIVISAS',
  identity: { userId: 'synthetic-user' },
  action: 'REGISTRAR',
  description: 'Registro sintético',
  idempotencyKey: 'synthetic-idempotency-key',
  idCorrelacion: 'synthetic-correlation'
});

describe('logbook persistence adapters', () => {
  it('builds ObjectId type/range filters and descending id sort', () => {
    expect(buildAuditFilter({
      moduleId: 'TEF/DIVISAS',
      userId: 'synthetic-user',
      startDate: '2024-01-01',
      endDate: '2024-01-31'
    })).toEqual({
      idModulo: 'TEF/DIVISAS',
      idUsuario: 'synthetic-user',
      idConsumidor: { $exists: true },
      idCorrelacion: { $exists: true },
      _id: {
        $type: 'objectId',
        $gte: ObjectId.createFromTime(Math.floor(Date.parse('2024-01-01T00:00:00.000Z') / 1000)),
        $lt: ObjectId.createFromTime(Math.floor(Date.parse('2024-02-01T00:00:00.000Z') / 1000))
      }
    });
    expect(AUDIT_DESCENDING_ID_SORT).toEqual({ _id: -1 });
  });

  it('registers, queries and looks up through the collection port', async () => {
    const documents: AuditEventDocument[] = [];
    const collection = {
      insertOne: vi.fn(async (document: AuditEventDocument) => {
        const insertedDocument = { ...document, _id: ObjectId.createFromHexString('65a160800000000000000010') };
        documents.push(insertedDocument);
        return { acknowledged: true, insertedId: insertedDocument._id };
      }),
      find: vi.fn(() => ({
        sort: vi.fn(() => ({
          toArray: vi.fn(async () => documents)
        }))
      })),
      findOne: vi.fn(async (filter: { _id: ObjectId }) =>
        documents.find(document =>
          document._id.equals(filter._id)
          && document.idConsumidor !== undefined
          && document.idCorrelacion !== undefined
        ) ?? null)
    } as any;
    const persistence = new AuditPersistenceOperations(collection);

    await expect(persistence.register(event, { idConsumidor: 'synthetic-consumer' }))
      .resolves.toBe('65a160800000000000000010');
    await expect(persistence.findByFilters({ moduleId: 'TEF/DIVISAS' })).resolves.toHaveLength(1);
    await expect(persistence.findById('65a160800000000000000010'))
      .resolves.toMatchObject({ id: '65a160800000000000000010' });
    expect(collection.insertOne).toHaveBeenCalledWith(expect.objectContaining({
      idModulo: 'TEF/DIVISAS'
    }));
    expect(collection.insertOne.mock.calls[0][0]).not.toHaveProperty('_id');
    expect(collection.findOne).toHaveBeenCalledWith({
      _id: ObjectId.createFromHexString('65a160800000000000000010'),
      idConsumidor: { $exists: true },
      idCorrelacion: { $exists: true }
    });
    await expect(persistence.findById('2024-01-01T10:00:00.000')).resolves.toBeUndefined();
    expect(collection.findOne).toHaveBeenCalledTimes(1);
  });

  it('maps duplicate key errors to an idempotency domain error', async () => {
    const collection = {
      insertOne: vi.fn(async () => {
        throw Object.assign(new Error('duplicate'), {
          code: 11000,
          keyPattern: { idConsumidor: 1, claveIdempotencia: 1 }
        });
      })
    } as any;
    const persistence = new AuditPersistenceOperations(collection);

    await expect(persistence.register(event, { idConsumidor: 'synthetic-consumer' })).rejects.toMatchObject({
      name: 'DuplicateAuditEventError'
    });
  });

  it('creates the consumer-scoped idempotency index', async () => {
    const createIndex = vi.fn(async () => 'ux_bitacora_id_consumidor_idempotency');
    const persistence = new AuditPersistenceOperations({ createIndex } as any);

    await persistence.ensureIdempotencyIndex();

    expect(createIndex).toHaveBeenCalledWith(
      { idConsumidor: 1, claveIdempotencia: 1 },
      expect.objectContaining({
        unique: true,
        name: 'ux_bitacora_id_consumidor_idempotency',
        partialFilterExpression: {
          idConsumidor: { $exists: true },
          claveIdempotencia: { $exists: true }
        }
      })
    );
  });

  it('provides the three persistence ports from one in-memory adapter', async () => {
    const persistence = new InMemoryAuditEventPersistenceAdapter();

    const id = await persistence.register(event, { idConsumidor: 'synthetic-consumer' });
    await expect(persistence.findByFilters({ moduleId: 'TEF/DIVISAS' }))
      .resolves.toMatchObject([{ id, idempotencyKey: 'synthetic-idempotency-key' }]);
    await expect(persistence.findById(id)).resolves.toMatchObject({ id });
    await expect(persistence.findById('missing')).resolves.toBeUndefined();
  });

  it('allows the same idempotency key for different consumers', async () => {
    const persistence = new InMemoryAuditEventPersistenceAdapter();
    const otherEvent = event.withId('65a160800000000000000002');

    const firstId = await persistence.register(event, { idConsumidor: 'synthetic-consumer-a' });
    const secondId = await persistence.register(otherEvent, { idConsumidor: 'synthetic-consumer-b' });

    expect(secondId).not.toBe(firstId);
    await expect(persistence.register(event, { idConsumidor: 'synthetic-consumer-a' }))
      .rejects.toMatchObject({ name: 'DuplicateAuditEventError' });
  });

  it('returns only native ObjectId documents when legacy strings coexist', async () => {
    const nativeDocument = {
      ...toAuditEventDocument(event, { idConsumidor: 'synthetic-consumer' }),
      _id: ObjectId.createFromHexString('65a160800000000000000001')
    };
    const legacyDocument = { ...nativeDocument, _id: 'legacy-audit-1' } as unknown as AuditEventDocument;
    const collection = {
      find: vi.fn(() => ({
        sort: vi.fn(() => ({
          toArray: vi.fn(async () => [nativeDocument, legacyDocument]
            .filter(document => document._id instanceof ObjectId))
        }))
      }))
    } as any;
    const persistence = new AuditPersistenceOperations(collection);

    await expect(persistence.findByFilters({ moduleId: 'TEF/DIVISAS' }))
      .resolves.toEqual([event]);
    expect(collection.find).toHaveBeenCalledWith(expect.objectContaining({
      _id: { $type: 'objectId' }
    }));
  });
});
