/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */

/**
 * The sales of one day, unit and seller (`SaleRepository.totalsByDay`): what the sales reports and the dashboard sum.
 */
export interface SaleDayTotals {
  /** `YYYY-MM-DD` (the day of `at`). */
  day: string;
  unitId: number;
  /** 0 when the sale has no seller. */
  sellerId: number;
  /** How many sales. */
  count: number;
  /** Σ total. */
  total: number;
  /** The smallest sale key of the group: lets the caller keep the order in which the sellers first appear. */
  firstSaleId: number;
}
