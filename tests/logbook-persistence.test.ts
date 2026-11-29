import { AuditEvent } from '../src/modules/logbook/domain/audit-event';
import {
  AUDIT_DESCENDING_ID_SORT,
  AuditPersistenceOperations,
  buildAuditFilter
} from '../src/modules/logbook/infrastructure/audit.persistence';
import type { AuditEventDocument } from '../src/modules/logbook/infrastructure/audit-event.mapper';
import { InMemoryAuditEventPersistenceAdapter } from '../src/modules/logbook/infrastructure/in-memory-audit.repository';

const event = AuditEvent.create({
  id: '2024-01-01T10:00:00.000',
  moduleId: 'TEF/DIVISAS',
  identity: { userId: 'synthetic-user' },
  action: 'REGISTRAR',
  description: 'Registro sintético'
});

describe('logbook persistence adapters', () => {
  it('builds only the approved equality/range filter and descending id sort', () => {
    expect(buildAuditFilter({
      moduleId: 'TEF/DIVISAS',
      userId: 'synthetic-user',
      startDate: '2024-01-01T00:00:00.000',
      endDate: '2024-01-31T23:59:59.999'
    })).toEqual({
      idModulo: 'TEF/DIVISAS',
      idUsuario: 'synthetic-user',
      _id: {
        $gte: '2024-01-01T00:00:00.000',
        $lte: '2024-01-31T23:59:59.999'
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
      findOne: vi.fn(async () => documents[0] ?? null)
    } as any;
    const persistence = new AuditPersistenceOperations(collection);

    await expect(persistence.register(event)).resolves.toBe(event.id);
    await expect(persistence.findByFilters({ moduleId: 'TEF/DIVISAS' })).resolves.toHaveLength(1);
    await expect(persistence.findById(event.id)).resolves.toMatchObject({ id: event.id });
    expect(collection.insertOne).toHaveBeenCalledWith(expect.objectContaining({
      _id: event.id,
      idModulo: 'TEF/DIVISAS'
    }));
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
});
