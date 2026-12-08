import { ObjectId } from 'mongodb';
import { AuditEvent } from '../src/modules/logbook/domain/audit-event';
import {
  fromAuditEventDocument,
  toAuditEventDocument
} from '../src/modules/logbook/infrastructure/audit-event.mapper';

describe('logbook audit mapper', () => {
  it('maps the domain event to native ObjectId and canonical technical fields', () => {
    const event = AuditEvent.create({
      id: '65a160800000000000000001',
      moduleId: 'TEF/DIVISAS',
      identity: {
        userId: 'synthetic-user',
        firstName: 'Synthetic',
        paternalSurname: 'Tester',
        maternalSurname: 'Example'
      },
      action: 'EDITAR',
      description: 'Cambio sintético',
      idempotencyKey: 'synthetic-idempotency-key',
      idCorrelacion: 'synthetic-correlation',
      previousState: { active: false, limits: [0, 1] },
      currentState: { active: true, limits: [1, 2] }
    });

    const document = toAuditEventDocument(event, { idConsumidor: 'synthetic-consumer' });

    expect(document).toEqual({
      idModulo: 'TEF/DIVISAS',
      idUsuario: 'synthetic-user',
      nombre: 'Synthetic',
      apellidoPaterno: 'Tester',
      apellidoMaterno: 'Example',
      tipoAccion: 'EDITAR',
      descripcionAccion: 'Cambio sintético',
      idConsumidor: 'synthetic-consumer',
      claveIdempotencia: 'synthetic-idempotency-key',
      idCorrelacion: 'synthetic-correlation',
      datosAnteriores: { active: false, limits: [0, 1] },
      datosActuales: { active: true, limits: [1, 2] }
    });
    expect(document).not.toHaveProperty('identity');
    expect(document).not.toHaveProperty('_id');
    expect(document).not.toHaveProperty('previousState');
  });

  it('round-trips native fields and preserves optional state values', () => {
    const source = {
      _id: ObjectId.createFromHexString('65a160800000000000000001'),
      idModulo: 'TEF/DIVISAS',
      idUsuario: 'synthetic-user',
      idConsumidor: 'synthetic-consumer',
      claveIdempotencia: 'synthetic-idempotency-key',
      tipoAccion: 'REGISTRAR',
      descripcionAccion: 'Alta sintética',
      datosActuales: { active: false, amount: 0 }
    };

    const event = fromAuditEventDocument(source);
    expect(event).toMatchObject({
      id: '65a160800000000000000001',
      moduleId: 'TEF/DIVISAS',
      identity: { userId: 'synthetic-user' },
      action: 'REGISTRAR',
      description: 'Alta sintética',
      currentState: { active: false, amount: 0 }
    });
    expect(event.idCorrelacion).toBeUndefined();
    expect(event.previousState).toBeUndefined();
  });

  it('rejects legacy string identifiers instead of reconstructing them', () => {
    expect(() => fromAuditEventDocument({
      _id: 'legacy-audit-1',
      idModulo: 'TEF/DIVISAS',
      idUsuario: 'synthetic-user',
      idConsumidor: 'synthetic-consumer',
      tipoAccion: 'REGISTRAR',
      descripcionAccion: 'Registro sintético'
    })).toThrow('Invalid persisted audit field: _id');
  });

  it('rejects malformed persisted actions and document shapes', () => {
    expect(() => fromAuditEventDocument({
      _id: ObjectId.createFromHexString('65a160800000000000000002'),
      idModulo: 'TEF/DIVISAS',
      idUsuario: 'synthetic-user',
      idConsumidor: 'synthetic-consumer',
      tipoAccion: 'UNKNOWN',
      descripcionAccion: 'Registro sintético'
    })).toThrow('Invalid persisted audit action');

    expect(() => fromAuditEventDocument({
      _id: ObjectId.createFromHexString('65a160800000000000000003'),
      idModulo: 'TEF/DIVISAS',
      idUsuario: 'synthetic-user',
      idConsumidor: 'synthetic-consumer',
      tipoAccion: 'REGISTRAR',
      descripcionAccion: 'Registro sintético',
      datosActuales: []
    })).toThrow('Invalid persisted audit document');
  });

  it('copies state documents instead of sharing mutable infrastructure references', () => {
    const currentState = { active: true };
    const event = AuditEvent.create({
      id: '65a160800000000000000002',
      moduleId: 'TEF/DIVISAS',
      identity: { userId: 'synthetic-user' },
      action: 'EDITAR',
      description: 'Cambio sintético',
      idempotencyKey: 'synthetic-idempotency-key',
      currentState
    });

    const document = toAuditEventDocument(event, { idConsumidor: 'synthetic-consumer' });
    currentState.active = false;
    (document.datosActuales as { active: boolean }).active = false;

    expect(event.currentState).toEqual({ active: true });
  });
});
