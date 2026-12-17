/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import type { Sale } from '../sale/sale';
import type { SaleCategoryProductTotals } from '../sale/sale_category_product_totals';
import type { SaleCategoryTotals } from '../sale/sale_category_totals';
import type { SaleCriteria } from '../sale/sale_criteria';
import type { SaleDayTotals } from '../sale/sale_day_totals';
import type { SalePaymentTotals } from '../sale/sale_payment_totals';
import type { SaleProductTotals } from '../sale/sale_product_totals';
import type { SaleRowOrder } from '../sale/sale_row_order';
import type { VisitCriteria } from '../visit/visit_criteria';
import type { VisitDayCounts } from '../visit/visit_day_counts';
import type { VisitServiceLines } from '../visit/visit_service_lines';
import type { VisitedBreed } from '../visit/visited_breed';

/**
 * The reads of the dashboard, the reports and the sale export (`PetshopRepo.analytics`): aggregates over the sales and
 * the visits that match the criteria, and the sale rows of an export. The search index answers them when the backend's
 * search side holds the facts (Elasticsearch: the `sales` and `visits` indexes), SQL otherwise (no search side, or
 * Orama, which has no aggregates); the same criteria give the same answers.
 *
 * The criteria are read for their conditions only (their projection and order are ignored), and an aggregate is not
 * held to the `RowCap`: it answers one entry per group.
 */
export interface PetshopAnalytics {
  /** The sales per day, unit and seller (count, Σ total), ordered by day, unit and seller (`SaleRepository.totalsByDay`). */
  saleTotalsByDay(criteria: SaleCriteria): Promise<SaleDayTotals[]>;
  /** The payments per method (Σ amount), ordered by method (`SaleRepository.paymentTotals`). */
  salePaymentTotals(criteria: SaleCriteria): Promise<SalePaymentTotals[]>;
  /**
   * The product items per unit and product, ordered by unit, then by the product's first line in the unit
   * (`SaleRepository.productTotals`).
   */
  saleProductTotals(criteria: SaleCriteria): Promise<SaleProductTotals[]>;
  /**
   * The product items per top category of the product (`categoryRoots`: lines, Σ quantity, Σ revenue, distinct
   * customers), the most revenue first, then by category. The items of a product no longer there are left out.
   */
  saleCategoryTotals(criteria: SaleCriteria): Promise<SaleCategoryTotals[]>;
  /**
   * The first `perCategory` products of each top category by revenue (then by key): a top-N within each category.
   * Ordered by category, then the most revenue first, then by product.
   */
  topProductsByCategory(criteria: SaleCriteria, perCategory: number): Promise<SaleCategoryProductTotals[]>;
  /** How many sales match. */
  saleCount(criteria: SaleCriteria): Promise<number>;
  /**
   * The sales that match in the order of the terms (the texts in the Portuguese collation, an empty one last ascending
   * and first descending), the ties by key; the first `first` of them, with the row's fields: the unit, the seller and
   * the customer with their names, the cash register, the status, the payments, the total, the date and the item
   * count.
   */
  saleRows(criteria: SaleCriteria, order: readonly SaleRowOrder[], first: number): AsyncIterable<Sale>;

  /** The visits per day and first service (count), ordered by day, then service (`VisitRepository.countsByDay`). */
  visitCountsByDay(criteria: VisitCriteria): Promise<VisitDayCounts[]>;
  /**
   * The service lines per unit, service and the pet's size, ordered by unit, then by the group's first line in the unit
   * (`VisitRepository.serviceLines`).
   */
  visitServiceLines(criteria: VisitCriteria): Promise<VisitServiceLines[]>;
  /** The different pets of the visits per breed, ordered by breed (`VisitRepository.visitedPetsByBreed`). */
  visitedPetsByBreed(criteria: VisitCriteria): Promise<VisitedBreed[]>;
}
