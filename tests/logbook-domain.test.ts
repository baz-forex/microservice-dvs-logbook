import {
  AuditEvent,
  InvalidAuditEventError
} from '../src/modules/logbook/domain/audit-event';

const identity = {
  userId: 'synthetic-user',
  firstName: 'Synthetic',
  paternalSurname: 'Tester'
};

describe('logbook domain', () => {
  it('creates a valid audit event and reports details', () => {
    const event = AuditEvent.create({
      id: '65a160800000000000000001',
      moduleId: 'TEF/DIVISAS/CONFIGSPOTS',
      identity,
      action: 'EDITAR',
      description: 'Actualización sintética',
      previousState: { active: false },
      currentState: { active: true }
    });

    expect(event).toMatchObject({
      id: '65a160800000000000000001',
      moduleId: 'TEF/DIVISAS/CONFIGSPOTS',
      action: 'EDITAR',
      hasDetails: true
    });
  });

  it('rejects an empty or malformed module', () => {
    expect(() => AuditEvent.create({
      id: 'audit-1',
      moduleId: '',
      identity,
      action: 'REGISTRAR',
      description: 'Registro sintético'
    })).toThrow(InvalidAuditEventError);

    expect(() => AuditEvent.create({
      id: 'audit-2',
      moduleId: 'TEF/${operator}',
      identity,
      action: 'REGISTRAR',
      description: 'Registro sintético'
    })).toThrow(InvalidAuditEventError);
  });

  it('rejects unsupported actions and NoSQL operator keys', () => {
    expect(() => AuditEvent.create({
      id: 'audit-3',
      moduleId: 'TEF/DIVISAS',
      identity,
      action: 'UNKNOWN' as never,
      description: 'Registro sintético'
    })).toThrow(InvalidAuditEventError);

    expect(() => AuditEvent.create({
      id: 'audit-4',
      moduleId: 'TEF/DIVISAS',
      identity,
      action: 'REGISTRAR',
      description: 'Registro sintético',
      currentState: { $where: 'synthetic' }
    })).toThrow(InvalidAuditEventError);
  });

  it('rejects oversized descriptions and detail documents', () => {
    expect(() => AuditEvent.create({
      id: 'audit-5',
      moduleId: 'TEF/DIVISAS',
      identity,
      action: 'REGISTRAR',
      description: 'x'.repeat(4001)
    })).toThrow(InvalidAuditEventError);

    expect(() => AuditEvent.create({
      id: 'audit-6',
      moduleId: 'TEF/DIVISAS',
      identity,
      action: 'REGISTRAR',
      description: 'Registro sintético',
      currentState: { detail: 'x'.repeat(4001) }
    })).toThrow(InvalidAuditEventError);
  });

  it('does not expose mutable document references', () => {
    const currentState = { active: true };
    const event = AuditEvent.create({
      id: '65a160800000000000000007',
      moduleId: 'TEF/DIVISAS',
      identity,
      action: 'EDITAR',
      description: 'Registro sintético',
      currentState
    });

    currentState.active = false;
    expect(event.currentState).toEqual({ active: true });
    expect(() => {
      (event.currentState as { active: boolean }).active = false;
    }).toThrow();
  });
});
