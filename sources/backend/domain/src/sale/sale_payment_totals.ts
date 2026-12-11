/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import type { PaymentMethod } from 'petshop-shared-api';

/** The payments of one method (`SaleRepository.paymentTotals`). */
export interface SalePaymentTotals {
  method: PaymentMethod;
  /** Σ amount. */
  amount: number;
}
