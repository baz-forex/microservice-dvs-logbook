import { Inject, Injectable } from '@nestjs/common';
import { badRequest } from '../../../../common/errors';
import type { CatalogRepository } from '../../domain/ports';
import { validateCurrencyInput } from '../../domain/currency-factory';
import { CATALOG_REPOSITORY } from '../../tokens';
import type { UseCaseResult } from './use-case-result';

@Injectable()
export class UpdateCurrencyUseCase {
  constructor(@Inject(CATALOG_REPOSITORY) private readonly repository: CatalogRepository) {}

  async execute(id: unknown, activo: unknown): Promise<UseCaseResult<undefined>> {
    const errors = validateCurrencyInput(id);
    if (typeof activo !== 'boolean') errors.push('activo: Requerido');
    if (errors.length) throw badRequest(errors);
    const updated = await this.repository.updateCurrencyStatus(id as string, activo as boolean);
    if (!updated) return { empty: true };
    return {};
  }
}
