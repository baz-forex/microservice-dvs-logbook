import type {
  Collection,
  Document,
  Filter,
  Sort,
  UpdateFilter,
} from 'mongodb';
import type {
  AgeRange,
  CatalogItem,
  CountryNationality,
  Currency,
  OperationContext,
} from '../domain/models';
import type { CatalogKind } from '../domain/ports';
import { mapCatalogDocument } from './catalog.mapper';

export interface CatalogDocument extends Document {
  _id?: string;
  id?: string;
  id_cliente_amigo?: string;
  descripcion?: string;
  activo?: boolean;
  minimo?: number;
  maximo?: number;
  limites?: Currency['limites'];
  compra?: {
    estatus_banca?: string;
  };
}

export interface IdentificationDocument extends Document {
  _id: string;
  descripcion?: string;
  activo?: boolean;
}

export interface QuoteStatusDocument extends Document {
  _id?: string;
  descripcion?: string;
  activo: boolean;
}

export type CatalogCollection = Collection<CatalogDocument>;
export type CatalogFilter = Filter<CatalogDocument>;
export type CatalogSort = Sort;

interface IdentificationMatchStage extends Document {
  $match: CatalogFilter;
}

interface IdentificationProjectStage extends Document {
  $project: {
    _id: '$id_cliente_amigo';
    descripcion: 1;
    activo: 1;
  };
}

interface IdentificationSortStage extends Document {
  $sort: {
    _id: -1;
  };
}

interface QuoteStatusProjectStage extends Document {
  $project: {
    _id: 0;
    descripcion: '$compra.estatus_banca';
    activo: {
      $literal: true;
    };
  };
}

type CatalogPipeline =
  | IdentificationMatchStage
  | IdentificationProjectStage
  | IdentificationSortStage
  | QuoteStatusProjectStage;

export function buildCatalogFilter(kind: CatalogKind): CatalogFilter {
  if (kind === 'divisas') return { _id: { $ne: 'OLP' } };
  if (kind === 'identificaciones') return { id_cliente_amigo: { $exists: true } };
  return {};
}

export function buildCatalogSort(kind: CatalogKind): CatalogSort {
  return kind === 'paises' || kind === 'estados' ? { descripcion: 1 } : { _id: 1 };
}

export class CatalogPersistenceOperations {
  async find(
    kind: CatalogKind,
    collection: CatalogCollection,
  ): Promise<readonly (CatalogItem | CountryNationality | AgeRange)[]> {
    const filter = buildCatalogFilter(kind);
    const sort = buildCatalogSort(kind);

    if (kind === 'identificaciones') {
      const pipeline: CatalogPipeline[] = [
        { $match: filter },
        { $project: { _id: '$id_cliente_amigo', descripcion: 1, activo: 1 } },
        { $sort: { _id: -1 } },
      ];
      return (await collection.aggregate<IdentificationDocument>(pipeline).toArray())
        .map(document => mapCatalogDocument(document, kind));
    }

    if (kind === 'estatusCotizacion') {
      const pipeline: CatalogPipeline[] = [
        { $project: { _id: 0, descripcion: '$compra.estatus_banca', activo: { $literal: true } } },
      ];
      return (await collection.aggregate<QuoteStatusDocument>(pipeline).toArray())
        .map(document => mapCatalogDocument(document, kind));
    }

    return (await collection.find(filter).sort(sort).toArray())
      .map(document => mapCatalogDocument(document, kind));
  }

  async findCurrency(
    collection: CatalogCollection,
    id: string,
  ): Promise<Currency | undefined> {
    const document = await collection.findOne({ _id: id });
    return document
      ? {
        id,
        descripcion: String(document.descripcion),
        activo: Boolean(document.activo),
        limites: document.limites ?? [],
      }
      : undefined;
  }

  async updateCurrencyStatus(
    collection: CatalogCollection,
    id: string,
    activo: boolean,
  ): Promise<boolean> {
    const update: UpdateFilter<CatalogDocument> = { $set: { activo } };
    const result = await collection.updateOne({ _id: id }, update);
    return result.matchedCount > 0;
  }

  async createCurrency(
    collection: CatalogCollection,
    currency: Currency,
    _context: OperationContext,
  ): Promise<boolean> {
    try {
      await collection.insertOne({
        _id: currency.id,
        descripcion: currency.descripcion,
        activo: false,
        limites: currency.limites,
      });
      return true;
    } catch (error) {
      if (error instanceof Error && 'code' in error && error.code === 11000) return false;
      throw error;
    }
  }

  async compensateCurrency(
    collection: CatalogCollection,
    id: string,
    _context: OperationContext,
  ): Promise<boolean> {
    return (await collection.deleteOne({ _id: id })).deletedCount > 0;
  }
}
