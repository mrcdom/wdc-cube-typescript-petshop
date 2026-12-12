/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { ProjectionValues, type Repository } from 'wdc-persistence-domain';
import { fetchByKey } from '../repository_defaults';
import type { StockLevel } from './stock_level';
import { StockLevelCriteria } from './stock_level_criteria';
import type { StockLevelKey } from './stock_level_key';
import type { StockTotals } from './stock_totals';

const PV = ProjectionValues.INSTANCE;

/**
 * The StockLevel repository: the framework's `Repository` over the `StockLevel` bean (wdc-persistence-domain).
 *
 * Rules of every repository of the pet shop (the framework's contract, wdc-persistence-domain `Repository`):
 *
 * - `fetch` follows the `RowCap` (without `limit`, more than 1000 rows is an error); `fetchAll` (repository_defaults)
 *   pages it for the services that must scan a collection.
 * - The criteria carry the projection (`withProjection`); without one, `newProjection()`: the scalar fields and the
 *   foreign keys (`{ id }`), no lists.
 * - Without `orderBy`, by key.
 * - Key: product × unit (`StockLevelKey`): the bean's `product.id` and `unit.id`, both required by `insert` and
 *   `update`; without an order, by product, then unit.
 * - Writes: `insert` writes every column (quantity and minimum 0, batch empty when absent); `update(new, old,
 *   projection)` the projected fields that changed (`expires` absent clears it). No owned child table.
 * - `delete` refuses criteria without any criterion.
 */
export interface StockLevelRepository extends Repository<StockLevel, StockLevelCriteria, StockLevelKey> {
  /**
   * INTERNAL read, for the catalog's rows and the stock value report: the sums of the levels that match, one entry
   * per product, by product. Without the `RowCap` (one entry per product, the catalog's size): paging the levels
   * themselves took two and a half times one query on PGlite. The criteria's projection and order are ignored.
   */
  totalsByProduct(criteria: StockLevelCriteria): Promise<StockTotals[]>;
}

/** The defaults of `StockLevelRepository` (the Java interface's default methods): the implementations delegate to them. */
export const StockLevelRepository = {
  /** The scalar fields and the foreign keys. */
  newProjection(): StockLevel {
    return { product: { id: PV.i64 }, unit: { id: PV.i64 }, quantity: PV.i32, minimum: PV.i32, batch: PV.str, expires: PV.str };
  },

  /** By key, with the projection (`null`: `newProjection()`); `null` when there is no row. */
  fetchById(repository: StockLevelRepository, id: StockLevelKey | null | undefined, projection?: StockLevel | null): Promise<StockLevel | null> {
    if (id == null) return Promise.resolve(null);
    return fetchByKey(repository, new StockLevelCriteria().productId().eq(id.productId).unitId().eq(id.unitId), projection);
  },
} as const;
