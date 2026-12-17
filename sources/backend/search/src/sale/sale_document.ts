/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import type { SaleItemFact } from './sale_item_fact';
import type { SalePaymentFact } from './sale_payment_fact';

/**
 * A sale as the index stores it (one document per sale, the `sales` index), written from SQL (`SaleIndexer`): the
 * export's row (the record, the names of the unit, the seller and the customer, the payments, the item count), the
 * names' sort keys (`sortKey`) and search texts (`Words.fold`), the items and the payments as nested lists, and what
 * the criteria over those lists read on the document (the products and the methods).
 */
export interface SaleDocument {
  id?: number;
  unitId?: number;
  unitName?: string;
  cashId?: number;
  /** Absent for a sale without a seller (the aggregates' seller 0). */
  sellerId?: number;
  sellerName?: string;
  /** Absent for an anonymous sale. */
  customerId?: number;
  customerName?: string;
  status?: string;
  /** Cents. */
  total?: number;
  /** `YYYY-MM-DDTHH:MM`. */
  at?: string;
  /** The minutes of `at` (`minuteOf`): what its ranges compare. */
  minute?: number;
  /** The day of `at` (`YYYY-MM-DD`): the date the aggregates group by. */
  day?: string;
  itemCount?: number;

  unitSort?: string;
  sellerSort?: string;
  customerSort?: string;

  /** The sale's number as text (the search finds a part of it). */
  idSearch?: string;
  sellerSearch?: string;
  customerSearch?: string;

  /** The products of the items (`SaleCriteria.productId`), as texts. */
  productIds?: string[];
  /** The methods of the payments (`SaleCriteria.paymentMethod`). */
  methods?: string[];

  items?: SaleItemFact[];
  payments?: SalePaymentFact[];
}
