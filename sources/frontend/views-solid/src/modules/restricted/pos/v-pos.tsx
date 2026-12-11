/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * POS: item search (F2), size, service shortcuts, cart with editable quantity and discount, totals;
 * the payment dialogs (with the authorization window) and the receipt one (with printing).
 */
import type { ViewFactory } from 'wdc-cube-solid';
import { PosPaymentScope, PosReceiptScope, PosScope } from 'petshop-frontend-presentation/pos';
import { PosView } from './v-pos/v-pos';
import { PosPaymentView } from './v-pos/v-pos-payment';
import { PosReceiptView } from './v-pos/v-pos-receipt';
import './pos.css';

export { PosView } from './v-pos/v-pos';
export { PosPaymentView } from './v-pos/v-pos-payment';
export { PosReceiptView } from './v-pos/v-pos-receipt';

/** Registers the POS views. */
export function registerViews(rv: typeof ViewFactory.register): void {
  rv(PosScope, PosView);
  rv(PosPaymentScope, PosPaymentView);
  rv(PosReceiptScope, PosReceiptView);
}
