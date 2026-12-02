import { AuditEvent } from '../src/modules/logbook/domain/audit-event';
import {
  toLegacyAuditEvent,
  toLegacyAuditSummary
} from '../src/modules/logbook/presentation/audit-response.mapper';

describe('logbook response mapper', () => {
  const event = AuditEvent.create({
    id: '65a160800000000000000001',
    moduleId: 'TEF/DIVISAS',
    identity: {
      userId: 'synthetic-user',
      firstName: 'Synthetic',
      paternalSurname: 'Tester'
    },
    action: 'EDITAR',
    description: 'Cambio sintético',
    previousState: { active: false },
    currentState: { active: true }
  });

  it('minimizes list responses and sets detalle when state documents exist', () => {
    const summary = toLegacyAuditSummary({
      id: event.id!,
      moduleId: event.moduleId,
      identity: event.identity,
      action: event.action,
      description: event.description,
      hasDetails: true
    });

    expect(summary).toEqual({
      id: event.id!,
      idModulo: 'TEF/DIVISAS',
      idUsuario: 'synthetic-user',
      nombre: 'Synthetic',
      apellidoPaterno: 'Tester',
      tipoAccion: 'EDITAR',
      descripcionAccion: 'Cambio sintético',
      detalle: true
    });
    expect(summary).not.toHaveProperty('datosAnteriores');
    expect(summary).not.toHaveProperty('datosActuales');
  });

  it('keeps state documents for individual responses only', () => {
    expect(toLegacyAuditEvent(event)).toEqual({
      id: event.id,
      idModulo: 'TEF/DIVISAS',
      idUsuario: 'synthetic-user',
      nombre: 'Synthetic',
      apellidoPaterno: 'Tester',
      tipoAccion: 'EDITAR',
      descripcionAccion: 'Cambio sintético',
      detalle: true,
      datosAnteriores: { active: false },
      datosActuales: { active: true }
    });
  });
});
