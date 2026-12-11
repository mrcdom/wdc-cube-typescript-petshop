/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Superfície pública da área `pos` (subcaminho do pacote).
 */
export { PosKeys } from './pos.key';
export { PosPresenter } from './pos.presenter';
export { PosScope } from './pos.scope';
export { POS_SEARCH_SIZE } from './pos-api';
export {
  cartDiscount,
  cartItemsOf,
  cartQuantity,
  itemsEdited,
  itemsWithHit,
  itemsWithout,
  MIN_SEARCH,
  resultsResized,
  reuseLines,
  searchResultsOf,
} from './pos-cart';
export type { PosProductHit, SearchHit, ShortcutLine } from './pos-lines';
export { PosPaymentKeys } from './payment/pos-payment.key';
export { PosPaymentPresenter } from './payment/pos-payment.presenter';
export { PosPaymentScope } from './payment/pos-payment.scope';
export { PosReceiptKeys } from './receipt/pos-receipt.key';
export { PosReceiptPresenter } from './receipt/pos-receipt.presenter';
export { PosReceiptScope } from './receipt/pos-receipt.scope';
