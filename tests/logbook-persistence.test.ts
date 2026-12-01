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
  description: 'Registro sintético'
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
        documents.push(document);
        return { acknowledged: true, insertedId: document._id };
      }),
      find: vi.fn(() => ({
        sort: vi.fn(() => ({
          toArray: vi.fn(async () => documents)
        }))
      })),
      findOne: vi.fn(async (filter: { _id: ObjectId }) =>
        documents.find(document => document._id.equals(filter._id)) ?? null)
    } as any;
    const persistence = new AuditPersistenceOperations(collection);

    await expect(persistence.register(event)).resolves.toBe(event.id);
    await expect(persistence.findByFilters({ moduleId: 'TEF/DIVISAS' })).resolves.toHaveLength(1);
    await expect(persistence.findById(event.id)).resolves.toMatchObject({ id: event.id });
    expect(collection.insertOne).toHaveBeenCalledWith(expect.objectContaining({
      _id: ObjectId.createFromHexString(event.id),
      idModulo: 'TEF/DIVISAS'
    }));
    expect(collection.findOne).toHaveBeenCalledWith({
      _id: ObjectId.createFromHexString(event.id)
    });
    await expect(persistence.findById('2024-01-01T10:00:00.000')).resolves.toBeUndefined();
    expect(collection.findOne).toHaveBeenCalledTimes(1);
  });

  it('maps duplicate key errors to an idempotency domain error', async () => {
    const collection = {
      insertOne: vi.fn(async () => { throw Object.assign(new Error('duplicate'), { code: 11000 }); })
    } as any;
    const persistence = new AuditPersistenceOperations(collection);

    await expect(persistence.register(event)).rejects.toMatchObject({
      name: 'DuplicateAuditEventError'
    });
  });

  it('provides the three persistence ports from one in-memory adapter', async () => {
    const persistence = new InMemoryAuditEventPersistenceAdapter();

    await persistence.register(event);
    await expect(persistence.findByFilters({ moduleId: 'TEF/DIVISAS' })).resolves.toEqual([event]);
    await expect(persistence.findById(event.id)).resolves.toBe(event);
    await expect(persistence.findById('missing')).resolves.toBeUndefined();
  });

  it('returns only native ObjectId documents when legacy strings coexist', async () => {
    const nativeDocument = toAuditEventDocument(event);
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
