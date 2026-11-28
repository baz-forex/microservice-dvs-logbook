import { Inject, Injectable } from '@nestjs/common';
import type { CatalogItem, CountryNationality, AgeRange } from '../../domain/models';
import type { CatalogKind, CatalogRepository } from '../../domain/ports';
import { CATALOG_REPOSITORY } from '../../tokens';
import type { UseCaseResult } from './use-case-result';

@Injectable()
export class ListCatalogUseCase {
  constructor(@Inject(CATALOG_REPOSITORY) private readonly repository: CatalogRepository) {}

  async execute(kind: CatalogKind): Promise<UseCaseResult<readonly (CatalogItem | CountryNationality | AgeRange)[]>> {
    const values = await this.repository.find(kind);
    if (values.length === 0) return { empty: true };
    return { value: values };
  }
}
