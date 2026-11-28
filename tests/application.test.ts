import { ListCatalogUseCase } from '../src/modules/catalogs/application/use-cases/list-catalog.use-case';
import { RegisterCurrencyUseCase } from '../src/modules/catalogs/application/use-cases/register-currency.use-case';
import { UpdateCurrencyUseCase } from '../src/modules/catalogs/application/use-cases/update-currency.use-case';
import { CatalogsError } from '../src/common/errors';
import type { CatalogRepository, AuditPort, ReferencePropagationPort, OperationJournal, OperationStage } from '../src/modules/catalogs/domain/ports';
import type { CatalogItem, Currency, OperationContext } from '../src/modules/catalogs/domain/models';

class RepositoryDouble implements CatalogRepository {
  readonly currencies = new Map<string, Currency>();
  readonly calls: string[] = [];
  failCompensation = false;
  async find(_kind: never): Promise<readonly CatalogItem[]> { this.calls.push('find'); return [{ id: 'A', descripcion: 'A' }]; }
  async findCurrency(id: string): Promise<Currency | undefined> { this.calls.push(`findCurrency:${id}`); return this.currencies.get(id); }
  async updateCurrencyStatus(id: string, activo: boolean): Promise<boolean> {
    this.calls.push(`update:${id}:${String(activo)}`);
    const item = this.currencies.get(id);
    if (!item) return false;
    item.activo = activo;
    return true;
  }
  async createCurrency(currency: Currency, _context: OperationContext): Promise<boolean> {
    this.calls.push(`create:${currency.id}`);
    if (this.currencies.has(currency.id)) return false;
    this.currencies.set(currency.id, currency);
    return true;
  }
  async compensateCurrency(id: string, _context: OperationContext): Promise<boolean> {
    this.calls.push(`compensate:${id}`);
    if (this.failCompensation) return false;
    return this.currencies.delete(id);
  }
}

class AuditDouble implements AuditPort {
  async register(): Promise<string> { return 'audit-1'; }
}

class PropagationDouble implements ReferencePropagationPort {
  constructor(private readonly matched: boolean) {}
  async addCurrency(): Promise<{ matched: boolean; stage: string }> { return { matched: this.matched, stage: 'synthetic' }; }
}

class JournalDouble implements OperationJournal {
  readonly stages: OperationStage[] = [];
  record(_context: OperationContext, stage: OperationStage): void { this.stages.push(stage); }
}

function useCases(repository: RepositoryDouble, regions = new PropagationDouble(true), segments = new PropagationDouble(true), journal = new JournalDouble()) {
  const list = new ListCatalogUseCase(repository);
  const update = new UpdateCurrencyUseCase(repository);
  const register = new RegisterCurrencyUseCase(repository, new AuditDouble(), regions, segments, journal);
  return {
    list: (kind: Parameters<ListCatalogUseCase['execute']>[0]) => list.execute(kind),
    updateCurrency: (id: unknown, activo: unknown) => update.execute(id, activo),
    registerCurrency: (id: unknown, description: unknown, context: Partial<OperationContext>, activo?: unknown) => register.execute(id, description, context, activo)
  };
}

describe('catalog application use cases', () => {
  it('returns query data and preserves empty as a not-found result', async () => {
    const repo = new RepositoryDouble();
     expect((await useCases(repo).list('paises')).value).toEqual([{ id: 'A', descripcion: 'A' }]);
     expect((await useCases(repo).list('estados')).empty).toBeUndefined();
  });
  it('updates only activo and remains idempotent', async () => {
    const repo = new RepositoryDouble();
    repo.currencies.set('EUR', { id: 'EUR', descripcion: 'EURO', activo: false, limites: [] });
     await useCases(repo).updateCurrency('EUR', true);
     await useCases(repo).updateCurrency('EUR', true);
    expect(repo.currencies.get('EUR')).toEqual({ id: 'EUR', descripcion: 'EURO', activo: true, limites: [] });
  });
  it('registers a currency once with four limits', async () => {
    const repo = new RepositoryDouble();
     await useCases(repo).registerCurrency('EUR', 'Euro', { correlationId: 'c-1' }, true);
    expect(repo.currencies.get('EUR')).toMatchObject({ activo: false });
    expect(repo.currencies.get('EUR')?.limites.every(limit => limit.activo === false)).toBe(true);
    expect(repo.currencies.get('EUR')?.limites.map(limit => limit.idTipoOperacion)).toEqual(['410', '411', '412', '413']);
     await expect(useCases(repo).registerCurrency('EUR', 'Euro', {})).rejects.toBeInstanceOf(CatalogsError);
  });
  it('compensates insertion when a propagation stage fails', async () => {
    const repo = new RepositoryDouble();
    const journal = new JournalDouble();
     await expect(useCases(repo, new PropagationDouble(false), new PropagationDouble(true), journal).registerCurrency('EUR', 'Euro', {})).rejects.toMatchObject({ status: 500 });
    expect(repo.currencies.has('EUR')).toBe(false);
    expect(repo.calls).toContain('compensate:EUR');
    expect(journal.stages).toEqual(expect.arrayContaining(['regions', 'compensation', 'failure']));
  });

  it('captures before/after snapshots for a successful controlled write', async () => {
    const repo = new RepositoryDouble();
    const before = structuredClone([...repo.currencies.entries()]);
     await useCases(repo).registerCurrency('EUR', 'Euro', { correlationId: 'snapshot-correlation' });
    const after = structuredClone([...repo.currencies.entries()]);
    expect(before).toEqual([]);
    expect(after).toHaveLength(1);
    expect(after[0]?.[1]).toMatchObject({ id: 'EUR', activo: false });
    expect(after[0]?.[1].limites).toHaveLength(4);
  });
});
