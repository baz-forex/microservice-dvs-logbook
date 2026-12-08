import {
  AuditCoordinationOperation,
  InvalidAuditTransitionError
} from '../src/modules/logbook/domain/audit-coordination';
import {
  calculateOperationFingerprint,
  canonicalizeOperation
} from '../src/modules/logbook/domain/audit-operation-fingerprint';
import { PrepareAuditUseCase } from '../src/modules/logbook/application/use-cases/prepare-audit.use-case';
import { ConfirmAuditUseCase } from '../src/modules/logbook/application/use-cases/confirm-audit.use-case';
import { CancelAuditUseCase } from '../src/modules/logbook/application/use-cases/cancel-audit.use-case';
import { ReconcileAuditUseCase } from '../src/modules/logbook/application/use-cases/reconcile-audit.use-case';
import {
  CoordinationFeatureDisabledError,
  IdempotencyConflictError
} from '../src/modules/logbook/application/use-cases/coordination-use-case-errors';
import { InMemoryAuditCoordinationRepository } from '../src/modules/logbook/infrastructure/in-memory-audit-coordination.repository';
import { InMemoryAuditEventPersistenceAdapter } from '../src/modules/logbook/infrastructure/in-memory-audit.repository';

const now = new Date('2026-12-08T12:00:00.000Z');
const policy = {
  isEnabled: () => true,
  getReservationDurationMs: () => 120_000
};
const clock = { now: () => new Date(now.getTime()) };

function createInitialOperation() {
  return AuditCoordinationOperation.initiate({
    idOperacion: 'operation-1',
    idempotencyKey: 'key-1',
    consumerId: 'consumer-a',
    moduleId: 'TEF/DIVISAS',
    userId: 'user-1',
    action: 'EDITAR',
    actionDescription: 'Cambio sintético',
    operationFingerprint: 'a'.repeat(64),
    now,
    expirationAt: new Date(now.getTime() + 120_000)
  });
}

describe('audit coordination domain', () => {
  it('accepts only the documented transitions and appends history', () => {
    const pending = createInitialOperation().prepare(new Date(now.getTime() + 120_000));
    expect(pending.state).toBe('PENDING');
    expect(pending.transitions).toHaveLength(1);
    expect(() => pending.confirm(now)).not.toThrow();
    expect(() => pending.cancel('CHANGE_NOT_APPLIED', now)).not.toThrow();
    expect(() => pending.requireReconciliation('RESULT_UNKNOWN', now)).not.toThrow();
    expect(() => pending.expire(now).confirm(now))
      .toThrow(InvalidAuditTransitionError);
    expect(() => pending.confirm(now).cancel('CHANGE_NOT_APPLIED', now))
      .toThrow(InvalidAuditTransitionError);
  });

  it('does not persist an unknown technical state', () => {
    expect(() => AuditCoordinationOperation.restore({
      ...createInitialOperation().toProperties(),
      state: 'ESTADO_DESCONOCIDO' as never
    })).toThrow();
    expect(() => AuditCoordinationOperation.initiate({
      idOperacion: 'operation-sensitive',
      idempotencyKey: 'key-sensitive',
      consumerId: 'consumer-a',
      moduleId: 'TEF/DIVISAS',
      userId: 'user-1',
      action: 'EDITAR',
      actionDescription: 'Evidencia sensible',
      operationFingerprint: 'c'.repeat(64),
      currentState: { password: 'synthetic-secret' },
      now,
      expirationAt: new Date(now.getTime() + 120_000)
    })).toThrow();
  });
});

describe('audit operation fingerprint', () => {
  const base = {
    idOperacion: 'operation-1',
    idModulo: 'TEF/DIVISAS',
    idUsuario: 'user-1',
    tipoAccion: 'EDITAR',
    descripcionAccion: '  Cambio sintético  ',
    datosAnteriores: { b: 2, a: ' valor ' }
  };

  it('sorts keys and normalizes text without including transport metadata', () => {
    expect(canonicalizeOperation(base)).toContain('"a":"valor"');
    expect(calculateOperationFingerprint(base)).toBe(calculateOperationFingerprint({
      ...base,
      datosAnteriores: { a: ' valor ', b: 2 }
    }));
    expect(calculateOperationFingerprint(base)).not.toBe(calculateOperationFingerprint({
      ...base,
      descripcionAccion: 'Otro cambio'
    }));
  });
});

describe('audit coordination use cases', () => {
  it('prepares, confirms once, cancels without history and reconciles unknown results', async () => {
    const historical = new InMemoryAuditEventPersistenceAdapter();
    const repository = new InMemoryAuditCoordinationRepository(historical);
    const prepare = new PrepareAuditUseCase(repository, policy, clock);
    const confirm = new ConfirmAuditUseCase(repository, policy, clock);
    const cancel = new CancelAuditUseCase(repository, policy, clock);
    const reconcile = new ReconcileAuditUseCase(repository, policy, clock, confirm, cancel);

    const prepared = await prepare.execute({
      idOperacion: 'operation-1',
      claveIdempotencia: 'key-1',
      idConsumidor: 'consumer-a',
      idModulo: 'TEF/DIVISAS',
      idUsuario: 'user-1',
      tipoAccion: 'EDITAR',
      descripcionAccion: 'Cambio sintético',
      datosAnteriores: { active: false },
      datosActuales: { active: true }
    });
    expect(prepared.created).toBe(true);
    expect(prepared.operation.state).toBe('PENDING');

    const repeated = await prepare.execute({
      idOperacion: 'operation-1',
      claveIdempotencia: 'key-1',
      idConsumidor: 'consumer-a',
      idModulo: 'TEF/DIVISAS',
      idUsuario: 'user-1',
      tipoAccion: 'EDITAR',
      descripcionAccion: 'Cambio sintético',
      datosAnteriores: { active: false },
      datosActuales: { active: true }
    });
    expect(repeated.created).toBe(false);
    await expect(prepare.execute({
      idOperacion: 'operation-1',
      claveIdempotencia: 'key-1',
      idConsumidor: 'consumer-a',
      idModulo: 'TEF/DIVISAS',
      idUsuario: 'user-1',
      tipoAccion: 'EDITAR',
      descripcionAccion: 'Contenido diferente'
    })).rejects.toBeInstanceOf(IdempotencyConflictError);

    const unknown = await reconcile.execute({
      idempotencyKey: 'key-1',
      consumerId: 'consumer-a',
      result: 'UNKNOWN'
    });
    expect(unknown.operation.state).toBe('REQUIRES_RECONCILIATION');

    const confirmed = await reconcile.execute({
      idempotencyKey: 'key-1',
      consumerId: 'consumer-a',
      result: 'APPLIED',
      verifiedState: { active: true }
    });
    expect(confirmed.operation.state).toBe('CONFIRMED');
    expect('auditEventId' in confirmed && confirmed.auditEventId)
      .toMatch(/^[0-9a-f]{24}$/u);

    const repeatedConfirmation = await confirm.execute({
      idempotencyKey: 'key-1',
      consumerId: 'consumer-a',
      verifiedState: { active: true }
    });
    expect(repeatedConfirmation.eventCreated).toBe(false);
    await expect(historical.findByFilters({ moduleId: 'TEF/DIVISAS' })).resolves.toHaveLength(1);
    const inconsistent = await reconcile.execute({
      idempotencyKey: 'key-1',
      consumerId: 'consumer-a',
      result: 'NOT_APPLIED',
      verifiedState: { active: false }
    });
    expect(inconsistent.operation.state).toBe('INCONSISTENT');

    const cancellable = await prepare.execute({
      idOperacion: 'operation-2',
      claveIdempotencia: 'key-2',
      idConsumidor: 'consumer-a',
      idModulo: 'TEF/DIVISAS',
      idUsuario: 'user-1',
      tipoAccion: 'EDITAR',
      descripcionAccion: 'Cancelación sintética'
    });
    const cancelled = await cancel.execute({
      idempotencyKey: 'key-2',
      consumerId: 'consumer-a',
      reason: 'CHANGE_NOT_APPLIED'
    });
    expect(cancellable.operation.state).toBe('PENDING');
    expect(cancelled.operation.state).toBe('CANCELLED');
    await expect(historical.findByFilters({ moduleId: 'TEF/DIVISAS' })).resolves.toHaveLength(1);
  });

  it('does not bypass a disabled coordination policy', async () => {
    const repository = new InMemoryAuditCoordinationRepository(
      new InMemoryAuditEventPersistenceAdapter()
    );
    const prepare = new PrepareAuditUseCase(repository, {
      isEnabled: () => false,
      getReservationDurationMs: () => 120_000
    }, clock);
    await expect(prepare.execute({
      idOperacion: 'operation-disabled',
      claveIdempotencia: 'key-disabled',
      idConsumidor: 'consumer-a',
      idModulo: 'TEF/DIVISAS',
      idUsuario: 'user-1',
      tipoAccion: 'EDITAR',
      descripcionAccion: 'No debe persistir'
    })).rejects.toBeInstanceOf(CoordinationFeatureDisabledError);
  });
});
