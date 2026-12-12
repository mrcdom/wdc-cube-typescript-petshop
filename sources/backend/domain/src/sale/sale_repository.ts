/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { ProjectionValues, type Repository } from 'wdc-persistence-domain';
import { fetchByKey } from '../repository_defaults';
import type { Sale } from './sale';
import { SaleCriteria } from './sale_criteria';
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
 * - Aggregates (`totalsByDay`, `paymentTotals`, `productTotals`): INTERNAL reads for the reports and the dashboard,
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

  /** By key, with the projection (`null`: `newProjection()`); `null` when there is no row. */
  fetchById(repository: SaleRepository, id: number | null | undefined, projection?: Sale | null): Promise<Sale | null> {
    if (id == null) return Promise.resolve(null);
    return fetchByKey(repository, new SaleCriteria().saleId().eq(id), projection);
  },
} as const;
