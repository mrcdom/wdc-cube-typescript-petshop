/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */

/**
 * An item of a sale, an element of the document's nested `items`: the record, its revenue, and what the aggregates over
 * the items group by beside it — an aggregate over a nested list reads only the elements' fields, so the sale's unit and
 * customer, and the product's category and top category, are said again in each element.
 */
export interface SaleItemFact {
  /** Position in the sale, from 1. */
  position?: number;
  kind?: string;
  /** The product or the service (by `kind`). */
  refId?: number;
  quantity?: number;
  /** Cents. */
  price?: number;
  /** Cents. */
  discount?: number;
  /** price × quantity − discount, in cents. */
  revenue?: number;
  /** The line as one comparable number: the sale's key × `LINE_SPAN` + the position (the first line of a group). */
  line?: number;
  /** The sale's unit. */
  unitId?: number;
  /** The sale's customer; absent for an anonymous sale. */
  customerId?: number;
  /** The product's category; absent for a service, or a product no longer there. */
  categoryId?: number;
  /** The top category of the product's (`categoryRoots`). */
  topCategoryId?: number;
}
