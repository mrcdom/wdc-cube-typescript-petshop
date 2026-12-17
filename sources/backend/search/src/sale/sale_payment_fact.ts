/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */

/** A payment of a sale, an element of the document's nested `payments`. */
export interface SalePaymentFact {
  /** Position in the sale, from 1. */
  position?: number;
  method?: string;
  /** Cents. */
  amount?: number;
  installments?: number;
}
