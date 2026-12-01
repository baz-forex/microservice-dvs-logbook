import { HttpCustomException } from '@gs/errors';
import { ValidationPipe } from '@nestjs/common';
import { CreateCurrencyDto, UpdateCurrencyDto } from '../src/modules/catalogs/presentation/catalog.dto';
import { createValidationException } from '../src/common/validation';

const bodyMetadata = (metatype: typeof CreateCurrencyDto | typeof UpdateCurrencyDto) => ({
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

describe('catalog DTO validation contract', () => {
  it('accepts the legacy id alias and active flag on registration', async () => {
    const value = await validationPipe().transform(
      { _id: 'USD', descripcion: 'Dólar', activo: true },
      bodyMetadata(CreateCurrencyDto)
    );

    expect(value).toBeInstanceOf(CreateCurrencyDto);
    expect(value.resolvedId()).toBe('USD');
    expect(value.activo).toBe(true);
  });

  it('rejects invalid active values and unknown properties with actionable details', async () => {
    await expect(validationPipe().transform(
      { id: 'USD', descripcion: 'Dólar', activo: 'invalid', extra: 'rejected' },
      bodyMetadata(CreateCurrencyDto)
    )).rejects.toSatisfy((error: unknown) => {
      expect(error).toBeInstanceOf(HttpCustomException);
      expect((error as HttpCustomException).details).toEqual(expect.arrayContaining([
        expect.stringContaining('activo'),
        expect.stringContaining('extra')
      ]));
      return true;
    });
  });

  it('requires an identifier and active boolean for updates', async () => {
    await expect(validationPipe().transform(
      { descripcion: 'Dólar' },
      bodyMetadata(UpdateCurrencyDto)
    )).rejects.toSatisfy((error: unknown) => {
      expect(error).toBeInstanceOf(HttpCustomException);
      expect((error as HttpCustomException).details).toEqual(expect.arrayContaining([
        expect.stringContaining('id'),
        expect.stringContaining('_id'),
        expect.stringContaining('activo')
      ]));
      return true;
    });
  });
});
