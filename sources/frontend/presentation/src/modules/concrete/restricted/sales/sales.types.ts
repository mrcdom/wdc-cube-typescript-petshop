/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Shapes of the `/sales` resource responses (from the contract, re-exported; the POS and the cash register also
 * use them), the list query and the seller.
 */
import type { PaymentMethod, SortTerm } from 'petshop-shared-api';

export type { SaleDetail, SaleItem, SaleItemDetail, SaleItemInput, SalePayment, SalesExport, SalesPage, SaleSummary, TaskStatus } from 'petshop-shared-api';

/** Sales list query. */
export interface SalesQuery {
  /** Unidade. */
  unitId: number;
  /** Period (API code). */
  period: string;
  /** Vendedor. */
  sellerId?: number | undefined;
  /** Payment method. */
  method?: PaymentMethod | undefined;
  /** Page, from 0. */
  page: number;
  /** Rows per page. */
  size: number;
  /** Order. */
  sort: readonly SortTerm[];
}

/** User who can show up as seller. */
export interface Seller {
  id: number;
  name: string;
  profile: string;
  unitIds: number[];
}
