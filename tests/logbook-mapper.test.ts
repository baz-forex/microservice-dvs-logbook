import { AuditEvent } from '../src/modules/logbook/domain/audit-event';
import {
  fromAuditEventDocument,
  toAuditEventDocument
} from '../src/modules/logbook/infrastructure/audit-event.mapper';

describe('logbook audit mapper', () => {
  it('maps the domain event to the legacy BSON field names without leaking domain types', () => {
    const event = AuditEvent.create({
      id: 'audit-1',
      moduleId: 'TEF/DIVISAS',
      identity: {
        userId: 'synthetic-user',
        firstName: 'Synthetic',
        paternalSurname: 'Tester',
        maternalSurname: 'Example'
      },
      action: 'EDITAR',
      description: 'Cambio sintético',
      correlationId: 'synthetic-correlation',
      previousState: { active: false, limits: [0, 1] },
      currentState: { active: true, limits: [1, 2] }
    });

    const document = toAuditEventDocument(event);

    expect(document).toEqual({
      _id: 'audit-1',
      idModulo: 'TEF/DIVISAS',
      idUsuario: 'synthetic-user',
      nombre: 'Synthetic',
      apellidoPaterno: 'Tester',
      apellidoMaterno: 'Example',
      tipoAccion: 'EDITAR',
      descripcionAccion: 'Cambio sintético',
      correlationId: 'synthetic-correlation',
      datosAnteriores: { active: false, limits: [0, 1] },
      datosActuales: { active: true, limits: [1, 2] }
    });
    expect(document).not.toHaveProperty('identity');
    expect(document).not.toHaveProperty('previousState');
  });

  it('round-trips legacy fields and preserves optional state values', () => {
    const source = {
      _id: 'legacy-audit-1',
      idModulo: 'TEF/DIVISAS',
      idUsuario: 'synthetic-user',
      tipoAccion: 'REGISTRAR',
      descripcionAccion: 'Alta sintética',
      datosActuales: { active: false, amount: 0 }
    };

    const event = fromAuditEventDocument(source);
    expect(event).toMatchObject({
      id: 'legacy-audit-1',
      moduleId: 'TEF/DIVISAS',
      identity: { userId: 'synthetic-user' },
      action: 'REGISTRAR',
      description: 'Alta sintética',
      currentState: { active: false, amount: 0 }
    });
    expect(event.correlationId).toBeUndefined();
    expect(event.previousState).toBeUndefined();
  });

  it('rejects malformed persisted actions and document shapes', () => {
    expect(() => fromAuditEventDocument({
      _id: 'legacy-audit-2',
      idModulo: 'TEF/DIVISAS',
      idUsuario: 'synthetic-user',
      tipoAccion: 'UNKNOWN',
      descripcionAccion: 'Registro sintético'
    })).toThrow('Invalid persisted audit action');

    expect(() => fromAuditEventDocument({
      _id: 'legacy-audit-3',
      idModulo: 'TEF/DIVISAS',
      idUsuario: 'synthetic-user',
      tipoAccion: 'REGISTRAR',
      descripcionAccion: 'Registro sintético',
      datosActuales: []
    })).toThrow('Invalid persisted audit document');
  });

  it('copies state documents instead of sharing mutable infrastructure references', () => {
    const currentState = { active: true };
    const event = AuditEvent.create({
      id: 'audit-2',
      moduleId: 'TEF/DIVISAS',
      identity: { userId: 'synthetic-user' },
      action: 'EDITAR',
      description: 'Cambio sintético',
      currentState
    });

    const document = toAuditEventDocument(event);
    currentState.active = false;
    (document.datosActuales as { active: boolean }).active = false;

    expect(event.currentState).toEqual({ active: true });
  });
});
