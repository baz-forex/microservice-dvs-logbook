import { validate } from 'class-validator';
import {
  AuditCoordinationOperation,
  RECONCILIATION_RESULTS
} from '../src/modules/logbook/domain/audit-coordination';
import {
  CancelAuditDto,
  PrepareAuditDto,
  ReconcileAuditDto
} from '../src/modules/logbook/presentation/audit-coordination.dto';
import { LogbookController } from '../src/modules/logbook/presentation/logbook.controller';
import type { AuditRequest } from '../src/modules/logbook/infrastructure/audit-consumer.guard';

function validPrepareDto(): PrepareAuditDto {
  return Object.assign(new PrepareAuditDto(), {
    idOperacion: 'operation-http',
    claveIdempotencia: 'key-http',
    idModulo: 'TEF/DIVISAS',
    idUsuario: 'user-http',
    tipoAccion: 'EDITAR',
    descripcionAccion: 'Cambio HTTP sintético'
  });
}

describe('audit coordination HTTP boundary', () => {
  it('accepts only canonical Spanish cancellation reasons', async () => {
    for (const motivo of ['CAMBIO_NO_APLICADO', 'DUPLICADO_SIN_CAMBIO', 'VALIDACION_NEGOCIO']) {
      const dto = Object.assign(new CancelAuditDto(), {
        claveIdempotencia: 'key-http',
        motivo
      });
      expect(await validate(dto)).toHaveLength(0);
    }
    const legacyDto = Object.assign(new CancelAuditDto(), {
      claveIdempotencia: 'key-http',
      motivo: 'CHANGE_NOT_APPLIED'
    });
    expect(await validate(legacyDto)).not.toHaveLength(0);
  });

  it('accepts only canonical Spanish reconciliation results', async () => {
    for (const resultado of RECONCILIATION_RESULTS) {
      const dto = Object.assign(new ReconcileAuditDto(), {
        claveIdempotencia: 'key-http',
        resultado
      });
      expect(await validate(dto)).toHaveLength(0);
    }
    for (const resultado of ['APPLIED', 'NOT_APPLIED', 'UNKNOWN', 'INCONSISTENT']) {
      const dto = Object.assign(new ReconcileAuditDto(), {
        claveIdempotencia: 'key-http',
        resultado
      });
      expect(await validate(dto)).not.toHaveLength(0);
    }
  });

  it('rejects extra identity fields before a use case can run', async () => {
    const dto = Object.assign(validPrepareDto(), { idConsumidor: 'spoofed-consumer' });
    const errors = await validate(dto, {
      whitelist: true,
      forbidNonWhitelisted: true,
      forbidUnknownValues: true
    });
    expect(errors.some(error => error.property === 'idConsumidor')).toBe(true);
  });

  it('maps the trusted principal into the command and never returns the fingerprint', async () => {
    const operation = AuditCoordinationOperation.initiate({
      idOperacion: 'operation-http',
      idempotencyKey: 'key-http',
      consumerId: 'trusted-consumer',
      moduleId: 'TEF/DIVISAS',
      userId: 'user-http',
      action: 'EDITAR',
      actionDescription: 'Cambio HTTP sintético',
      operationFingerprint: 'd'.repeat(64),
      now: new Date('2026-12-08T12:00:00.000Z'),
      expirationAt: new Date('2026-12-08T12:02:00.000Z')
    }).prepare(new Date('2026-12-08T12:02:00.000Z'));
    const prepare = { execute: vi.fn(async () => ({ operation, created: true })) };
    const controller = new LogbookController(
      {} as never,
      {} as never,
      {} as never,
      prepare as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never
    );
    const request = {
      auditPrincipal: { idConsumidor: 'trusted-consumer' }
    } as AuditRequest;

    const response = await controller.prepareAudit(validPrepareDto(), request);
    expect(prepare.execute).toHaveBeenCalledWith(expect.objectContaining({
      idConsumidor: 'trusted-consumer'
    }));
    expect(response).not.toHaveProperty('huellaOperacion');
    expect(response).toMatchObject({
      resultado: {
        idOperacion: 'operation-http',
        estadoAuditoria: 'PENDIENTE'
      }
    });
  });
});
