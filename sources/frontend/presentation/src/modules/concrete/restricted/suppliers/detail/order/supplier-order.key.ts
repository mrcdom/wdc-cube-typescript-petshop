/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Keys of `/store/suppliers/detail/order` (Pedido de compra): the place and the names it reads and writes.
 */
import { readId } from '../../../../../../domain/index';
import type { RootPresenter } from '../../../../../root.presenter';
import { SupplierDetailKeys } from '../supplier-detail.key';

/** Prefix of this file's names — unique in the application. */
const PREFIX = 'fp';

/** Parameters: go to the address. Local code unique in THIS file. */
const P = {
  /** Pedido. */
  order: `${PREFIX}a`,
} as const;

/** Keys of `/store/suppliers/detail/order`. */
export class SupplierOrderKeys extends SupplierDetailKeys {
  static override readonly place = SupplierDetailKeys.place.child('order', async (app: RootPresenter) => {
    const { SupplierOrderPresenter } = await import('./supplier-order.presenter');
    return new SupplierOrderPresenter(app);
  });

  /** Pedido: id positivo, ou `undefined`. */
  get order(): number | undefined {
    return readId(this._intent.getParameterAsString(P.order));
  }

  set order(value: number | undefined) {
    this._intent.setParameter(P.order, value);
  }
}
