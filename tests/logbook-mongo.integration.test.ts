import { MongoClient } from 'mongodb';
import { AuditEvent } from '../src/modules/logbook/domain/audit-event';
import { DuplicateAuditEventError } from '../src/modules/logbook/application/use-cases/audit-use-case-errors';
import {
  AuditPersistenceOperations,
  type AuditCollection
} from '../src/modules/logbook/infrastructure/audit.persistence';

const hasMongoTestUri = process.env.LOGBOOK_MONGO_TEST_RUN === 'true'
  && Boolean(process.env.LOGBOOK_MONGO_TEST_URI);
const describeMongo = hasMongoTestUri ? describe : describe.skip;

describeMongo('logbook MongoDB integration', () => {
  const databaseName = process.env.LOGBOOK_MONGO_TEST_DB || 'LogbookIntegrationVerification';
  const collectionName = `bitacoraPortalDivisas_integration_${process.pid}`;
  let client: MongoClient;
  let persistence: AuditPersistenceOperations;

  beforeAll(async () => {
    client = new MongoClient(process.env.LOGBOOK_MONGO_TEST_URI || '');
    await client.connect();
    const collection = client.db(databaseName).collection(collectionName) as AuditCollection;
    persistence = new AuditPersistenceOperations(collection);
    await persistence.ensureIdempotencyIndex();
  });

  afterAll(async () => {
    if (client) {
      await client.db(databaseName).collection(collectionName).drop().catch(() => undefined);
      await client.close();
    }
  });

  it('registers, queries, looks up and deduplicates a synthetic event', async () => {
    const event = AuditEvent.create({
      moduleId: 'TEF/DIVISAS',
      identity: { userId: 'synthetic-local-user' },
      action: 'REGISTRAR',
      description: 'Synthetic local MongoDB verification',
      idempotencyKey: 'synthetic-local-idempotency',
      idCorrelacion: 'synthetic-local-correlation',
      currentState: { active: true }
    });
    const context = { idConsumidor: 'synthetic-local-consumer' };

    const id = await persistence.register(event, context);
    const stored = await persistence.findById(id);
    const filtered = await persistence.findByFilters({ moduleId: 'TEF/DIVISAS' });

    expect(id).toMatch(/^[0-9a-f]{24}$/u);
    expect(stored).toMatchObject({
      moduleId: 'TEF/DIVISAS',
      idCorrelacion: 'synthetic-local-correlation'
    });
    expect(filtered).toHaveLength(1);
    await expect(persistence.register(event, context)).rejects.toBeInstanceOf(DuplicateAuditEventError);
  });
});
