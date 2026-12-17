/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { ProjectionValues, type Repository } from 'wdc-persistence-domain';
import { fetchByKey } from '../repository_defaults';
import type { Sale } from './sale';
import { SaleCriteria } from './sale_criteria';
import type { SaleCategoryProductTotals } from './sale_category_product_totals';
import type { SaleCategoryTotals } from './sale_category_totals';
import type { SaleDayTotals } from './sale_day_totals';
import type { SalePaymentTotals } from './sale_payment_totals';
import type { SaleProductTotals } from './sale_product_totals';

const PV = ProjectionValues.INSTANCE;

/**
 * The Sale repository: the framework's `Repository` over the `Sale` bean (wdc-persistence-domain).
 *
 * Rules of every repository of the pet shop (the framework's contract, wdc-persistence-domain `Repository`):
 *
 * - `fetch` follows the `RowCap` (without `limit`, more than 1000 rows is an error); `fetchAll` (repository_defaults)
 *   pages it for the services that must scan a collection.
 * - The criteria carry the projection (`withProjection`); without one, `newProjection()`: the scalar fields and the
 *   foreign keys (`{ id }`), no lists.
 * - Without `orderBy`, by key.
 * - The items and payments are owned lists (`sale_items`, `sale_payments`): `insert` writes them; `update` rewrites a
 *   list when it is projected and changed; `delete` removes them with the sales (refuses empty criteria).
 * - `itemCount` is derived (the sum of the items' quantities), read-only.
 * - Criteria over the child lists: `productId` (an item of the product), `paymentMethod` (a payment of the method).
 * - Aggregates (`totalsByDay`, `paymentTotals`, `productTotals`, `categoryTotals`, `topProductsByCategory`): the SQL
 *   side of `PetshopRepo.analytics` (`SqlAnalytics`), INTERNAL reads for the reports and the dashboard,
 *   one statement each over the sales that match (the criteria's projection and order are ignored), without the
 *   `RowCap` (the result has one entry per group, not per sale): reading the period's sales to sum them in the
 *   resource took several times as long.
 */
export interface SaleRepository extends Repository<Sale, SaleCriteria, number> {
  /** The sales per day, unit and seller (count, Σ total), ordered by day, unit and seller. */
  totalsByDay(criteria: SaleCriteria): Promise<SaleDayTotals[]>;
  /** The payments per method (Σ amount), ordered by method. */
  paymentTotals(criteria: SaleCriteria): Promise<SalePaymentTotals[]>;
  /**
   * The product items (kind `product`) per unit and product (lines, Σ quantity, Σ revenue), ordered by unit, then by
   * the product's first line in the unit (`firstSaleId`, `firstPosition`). A product without its row still counts.
   */
  productTotals(criteria: SaleCriteria): Promise<SaleProductTotals[]>;
  /**
   * The product items per top category of the product (`roots`: each category's top one, `categoryRoots`), with the
   * lines, Σ quantity, Σ revenue and the distinct customers; the most revenue first, then by category. Items of a
   * product no longer there, or of a category `roots` does not have, are left out.
   */
  categoryTotals(criteria: SaleCriteria, roots: ReadonlyMap<number, number>): Promise<SaleCategoryTotals[]>;
  /**
   * The first `perCategory` products of each top category (`roots`) by revenue, then by key: ordered by category, then
   * the most revenue first, then by product.
   */
  topProductsByCategory(criteria: SaleCriteria, roots: ReadonlyMap<number, number>, perCategory: number): Promise<SaleCategoryProductTotals[]>;
}

/** The defaults of `SaleRepository` (the Java interface's default methods): the implementations delegate to them. */
export const SaleRepository = {
  /** The scalar fields and the foreign keys. */
  newProjection(): Sale {
    return {
      id: PV.i64,
      unit: { id: PV.i64 },
      cashRegister: { id: PV.i64 },
      seller: { id: PV.i64 },
      customer: { id: PV.i64 },
      status: 'draft',
      total: PV.i32,
      at: PV.str,
    };
  },

  /**
   * A sale's row (the list, the export: `PetshopAnalytics.saleRows`): the scalar fields, the names of the unit, the
   * seller and the customer, the payments and the item count.
   */
  rowProjection(): Sale {
    // prettier-ignore
    return {
      id:           PV.i64,
      unit:         { id: PV.i64, name: PV.str },
      cashRegister: { id: PV.i64 },
      seller:       { id: PV.i64, name: PV.str },
      customer:     { id: PV.i64, name: PV.str },
      status:       'draft',
      payments:     PV.singletonList({ method: 'cash' as const, amount: PV.i32, installments: PV.i32 }),
      total:        PV.i32,
      at:           PV.str,
      itemCount:    PV.i32,
    };
  },

  /** By key, with the projection (`null`: `newProjection()`); `null` when there is no row. */
  fetchById(repository: SaleRepository, id: number | null | undefined, projection?: Sale | null): Promise<Sale | null> {
    if (id == null) return Promise.resolve(null);
    return fetchByKey(repository, new SaleCriteria().saleId().eq(id), projection);
  },
} as const;
