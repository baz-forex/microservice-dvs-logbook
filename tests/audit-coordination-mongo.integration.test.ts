import { MongoClient } from 'mongodb';
import { AuditPersistenceOperations } from '../src/modules/logbook/infrastructure/audit.persistence';
import { AuditCoordinationPersistenceOperations } from '../src/modules/logbook/infrastructure/audit-coordination.persistence';
import type { AuditCollection } from '../src/modules/logbook/infrastructure/audit.persistence';
import type {
  CoordinationCollection,
  HistoricalAuditCollection
} from '../src/modules/logbook/infrastructure/audit-coordination.persistence';
import { PrepareAuditUseCase } from '../src/modules/logbook/application/use-cases/prepare-audit.use-case';
import { ConfirmAuditUseCase } from '../src/modules/logbook/application/use-cases/confirm-audit.use-case';

const enabled = process.env.LOGBOOK_COORDINATION_MONGO_TEST_RUN === 'true'
  && Boolean(process.env.LOGBOOK_COORDINATION_MONGO_TEST_URI);
const describeMongo = enabled ? describe : describe.skip;

describeMongo('transactional audit coordination MongoDB integration', () => {
  const databaseName = process.env.LOGBOOK_COORDINATION_MONGO_TEST_DB
    || 'LogbookCoordinationIntegrationVerification';
  const suffix = `${process.pid}_${Date.now()}`;
  const coordinationName = `operacionesAuditoria_integration_${suffix}`;
  const historyName = `bitacoraPortalDivisas_integration_${suffix}`;
  let client: MongoClient;
  let coordination: AuditCoordinationPersistenceOperations;
  let history: AuditPersistenceOperations;

  beforeAll(async () => {
    client = new MongoClient(process.env.LOGBOOK_COORDINATION_MONGO_TEST_URI || '');
    await client.connect();
    const database = client.db(databaseName);
    const historyCollection = database.collection(historyName) as AuditCollection;
    history = new AuditPersistenceOperations(historyCollection);
    await history.ensureIdempotencyIndex();
    coordination = new AuditCoordinationPersistenceOperations(
      database.collection(coordinationName) as CoordinationCollection,
      database.collection(historyName) as HistoricalAuditCollection
    );
    await coordination.ensureUniqueIndex();
  });

  afterAll(async () => {
    if (client) {
      await client.db(databaseName).collection(coordinationName).drop().catch(() => undefined);
      await client.db(databaseName).collection(historyName).drop().catch(() => undefined);
      await client.close();
    }
  });

  it('keeps one coordination document and one event under concurrent confirmation', async () => {
    const clock = { now: () => new Date('2026-12-08T12:00:00.000Z') };
    const policy = {
      isEnabled: () => true,
      getReservationDurationMs: () => 120_000
    };
    const prepare = new PrepareAuditUseCase(coordination, policy, clock);
    const confirm = new ConfirmAuditUseCase(coordination, policy, clock);
    const command = {
      idOperacion: 'mongo-operation',
      claveIdempotencia: 'mongo-key',
      idConsumidor: 'mongo-consumer',
      idModulo: 'TEF/DIVISAS',
      idUsuario: 'mongo-user',
      tipoAccion: 'EDITAR' as const,
      descripcionAccion: 'Verificación sintética'
    };

    const preparations = await Promise.all([
      prepare.execute(command),
      prepare.execute(command)
    ]);
    expect(preparations.filter(result => result.created)).toHaveLength(1);

    const confirmations = await Promise.all([
      confirm.execute({
        idempotencyKey: command.claveIdempotencia,
        consumerId: command.idConsumidor,
        verifiedState: { active: true }
      }),
      confirm.execute({
        idempotencyKey: command.claveIdempotencia,
        consumerId: command.idConsumidor,
        verifiedState: { active: true }
      })
    ]);
    expect(new Set(confirmations.map(result => result.auditEventId)).size).toBe(1);

    const database = client.db(databaseName);
    await expect(database.collection(coordinationName).countDocuments()).resolves.toBe(1);
    await expect(database.collection(historyName).countDocuments()).resolves.toBe(1);
    await expect(coordination.findByKey('other-consumer', command.claveIdempotencia))
      .resolves.toBeUndefined();
  });
});
