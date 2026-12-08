import { HttpCustomException } from '@gs/errors';
import { ValidationPipe } from '@nestjs/common';
import { CreateAuditEventDto } from '../src/modules/logbook/presentation/audit-event.dto';
import { createValidationException } from '../src/common/validation';

const bodyMetadata = (metatype: typeof CreateAuditEventDto) => ({
  type: 'body' as const,
  metatype,
  data: ''
});

function validationPipe(): ValidationPipe {
  return new ValidationPipe({
    transform: true,
    whitelist: true,
    forbidNonWhitelisted: true,
    forbidUnknownValues: true,
    validationError: { target: false, value: false },
    exceptionFactory: createValidationException
  });
}

describe('logbook DTO validation contract', () => {
  it('accepts the functional internal audit payload', async () => {
    const value = await validationPipe().transform(
      {
        claveIdempotencia: 'synthetic-key',
        idUsuario: 'synthetic-user',
        idModulo: 'TEF/DIVISAS',
        tipoAccion: 'REGISTRAR',
        descripcion: 'Registro sintético',
        nombre: 'Synthetic',
        datosActuales: { active: true }
      },
      bodyMetadata(CreateAuditEventDto)
    );

    expect(value).toBeInstanceOf(CreateAuditEventDto);
  });

  it('rejects legacy properties and consumer-supplied correlation', async () => {
    await expect(validationPipe().transform(
      {
        claveIdempotencia: 'synthetic-key',
        idUsuario: 'synthetic-user',
        idModulo: 'TEF/DIVISAS',
        tipoAccion: 'REGISTRAR',
        descripcion: 'Registro sintético',
        id: '65a160800000000000000001',
        moduleId: 'TEF/DIVISAS',
        consumerId: 'synthetic-legacy-consumer',
        idCorrelacion: 'synthetic-correlation'
      },
      bodyMetadata(CreateAuditEventDto)
    )).rejects.toSatisfy((error: unknown) => {
      expect(error).toBeInstanceOf(HttpCustomException);
      expect((error as HttpCustomException).details).toEqual(expect.arrayContaining([
        expect.stringContaining('id'),
        expect.stringContaining('moduleId'),
        expect.stringContaining('consumerId'),
        expect.stringContaining('idCorrelacion')
      ]));
      return true;
    });
  });
});
