/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `PetshopRepo.analytics` over SQL (no search side, or one without the facts: Orama): the repositories' aggregates
 * (`SaleRepository.totalsByDay`..., `VisitRepository.countsByDay`...), one statement each. The top categories come from
 * the category tree, read once per request (tens of rows); the export's rows are read whole and sorted here, in the
 * Portuguese collation, as the service sorted them before.
 */
import {
  CategoryCriteria,
  categoryRoots,
  fetchAll,
  SALE_ROW_VALUES,
  SaleRepository,
  type PetshopAnalytics,
  type PetshopRepo,
  type Sale,
  type SaleCategoryProductTotals,
  type SaleCategoryTotals,
  type SaleCriteria,
  type SaleDayTotals,
  type SalePaymentTotals,
  type SaleProductTotals,
  type SaleRowOrder,
  type VisitCriteria,
  type VisitDayCounts,
  type VisitedBreed,
  type VisitServiceLines,
} from 'petshop-backend-domain';
import { sortBy } from 'petshop-backend-domain/util/sort';
import { ProjectionValues } from 'wdc-persistence-domain';

const PV = ProjectionValues.INSTANCE;

export class SqlAnalytics implements PetshopAnalytics {
  #rootsRead: Promise<Map<number, number>> | undefined;

  constructor(readonly repo: PetshopRepo) {}

  saleTotalsByDay(criteria: SaleCriteria): Promise<SaleDayTotals[]> {
    return this.repo.sales.totalsByDay(criteria);
  }

  salePaymentTotals(criteria: SaleCriteria): Promise<SalePaymentTotals[]> {
    return this.repo.sales.paymentTotals(criteria);
  }

  saleProductTotals(criteria: SaleCriteria): Promise<SaleProductTotals[]> {
    return this.repo.sales.productTotals(criteria);
  }

  async saleCategoryTotals(criteria: SaleCriteria): Promise<SaleCategoryTotals[]> {
    return this.repo.sales.categoryTotals(criteria, await this.#roots());
  }

  async topProductsByCategory(criteria: SaleCriteria, perCategory: number): Promise<SaleCategoryProductTotals[]> {
    return this.repo.sales.topProductsByCategory(criteria, await this.#roots(), perCategory);
  }

  saleCount(criteria: SaleCriteria): Promise<number> {
    return this.repo.sales.count(criteria);
  }

  async *saleRows(criteria: SaleCriteria, order: readonly SaleRowOrder[], first: number): AsyncIterable<Sale> {
    // prettier-ignore
    const rows = await fetchAll(this.repo.sales, criteria
      .withProjection(SaleRepository.rowProjection()));
    yield* sortBy(rows, order, SALE_ROW_VALUES).slice(0, first);
  }

  visitCountsByDay(criteria: VisitCriteria): Promise<VisitDayCounts[]> {
    return this.repo.visits.countsByDay(criteria);
  }

  visitServiceLines(criteria: VisitCriteria): Promise<VisitServiceLines[]> {
    return this.repo.visits.serviceLines(criteria);
  }

  visitedPetsByBreed(criteria: VisitCriteria): Promise<VisitedBreed[]> {
    return this.repo.visits.visitedPetsByBreed(criteria);
  }

  /** Each category's top one (once per repo: a request). */
  #roots(): Promise<Map<number, number>> {
    this.#rootsRead ??= (async () => {
      // prettier-ignore
      const all = await fetchAll(this.repo.categories, new CategoryCriteria()
        .withProjection({ id: PV.i64, parent: { id: PV.i64 } }));
      return categoryRoots(new Map(all.map((c) => [c.id!, c.parent?.id ?? null])));
    })();
    return this.#rootsRead;
  }
}
