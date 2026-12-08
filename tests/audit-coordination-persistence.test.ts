import {
  AuditCoordinationOperation
} from '../src/modules/logbook/domain/audit-coordination';
import {
  COORDINATION_UNIQUE_INDEX,
  fromAuditCoordinationDocument,
  toAuditCoordinationDocument
} from '../src/modules/logbook/infrastructure/audit-coordination.mapper';
import { InMemoryAuditCoordinationRepository } from '../src/modules/logbook/infrastructure/in-memory-audit-coordination.repository';
import { InMemoryAuditEventPersistenceAdapter } from '../src/modules/logbook/infrastructure/in-memory-audit.repository';
import { PrepareAuditUseCase } from '../src/modules/logbook/application/use-cases/prepare-audit.use-case';
import { ConfirmAuditUseCase } from '../src/modules/logbook/application/use-cases/confirm-audit.use-case';

const clock = {
  now: () => new Date('2026-12-08T12:00:00.000Z')
};
const policy = {
  isEnabled: () => true,
  getReservationDurationMs: () => 120_000
};

function operation() {
  return AuditCoordinationOperation.initiate({
    idOperacion: 'operation-map',
    idempotencyKey: 'key-map',
    consumerId: 'consumer-map',
    moduleId: 'TEF/DIVISAS',
    userId: 'user-map',
    action: 'EDITAR',
    actionDescription: 'Mapeo sintético',
    operationFingerprint: 'b'.repeat(64),
    previousState: { active: false },
    currentState: { active: true },
    now: clock.now(),
    expirationAt: new Date('2026-12-08T12:02:00.000Z')
  }).prepare(new Date('2026-12-08T12:02:00.000Z'), 'correlation-map');
}

describe('audit coordination persistence', () => {
  it('round-trips BSON dates, append-only history and sanitized optional documents', () => {
    const original = operation();
    const restored = fromAuditCoordinationDocument(toAuditCoordinationDocument(original));
    expect(restored.toProperties()).toMatchObject({
      idOperacion: 'operation-map',
      consumerId: 'consumer-map',
      idempotencyKey: 'key-map',
      state: 'PENDING',
      previousState: { active: false },
      currentState: { active: true }
    });
    expect(toAuditCoordinationDocument(original).fechaCreacion).toBeInstanceOf(Date);
    expect(toAuditCoordinationDocument(original).historialTransiciones).toHaveLength(1);
  });

  it('exposes the approved unique coordination index without creating it', () => {
    expect(COORDINATION_UNIQUE_INDEX).toEqual({
      name: 'ux_operacionesAuditoria_idConsumidor_claveIdempotencia',
      key: { idConsumidor: 1, claveIdempotencia: 1 },
      unique: true
    });
  });

  it('isolates consumers and produces one operation and event under concurrent calls', async () => {
    const historical = new InMemoryAuditEventPersistenceAdapter();
    const repository = new InMemoryAuditCoordinationRepository(historical);
    const prepare = new PrepareAuditUseCase(repository, policy, clock);
    const confirm = new ConfirmAuditUseCase(repository, policy, clock);
    const command = {
      idOperacion: 'operation-concurrent',
      claveIdempotencia: 'key-concurrent',
      idConsumidor: 'consumer-a',
      idModulo: 'TEF/DIVISAS',
      idUsuario: 'user-a',
      tipoAccion: 'EDITAR' as const,
      descripcionAccion: 'Concurrencia sintética'
    };

    const preparations = await Promise.all([
      prepare.execute(command),
      prepare.execute(command)
    ]);
    expect(preparations.filter(result => result.created)).toHaveLength(1);

    const otherConsumer = await prepare.execute({
      ...command,
      idOperacion: 'operation-other-consumer',
      idConsumidor: 'consumer-b'
    });
    expect(otherConsumer.created).toBe(true);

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
    expect(confirmations.map(result => result.auditEventId).every(Boolean)).toBe(true);
    expect(new Set(confirmations.map(result => result.auditEventId)).size).toBe(1);
    expect(confirmations.filter(result => result.eventCreated)).toHaveLength(1);
    await expect(historical.findByFilters({ moduleId: 'TEF/DIVISAS' })).resolves.toHaveLength(1);
  });
});
