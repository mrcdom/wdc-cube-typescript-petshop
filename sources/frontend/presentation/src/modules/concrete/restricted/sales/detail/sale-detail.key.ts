/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Keys of `/store/sales/detail` (Venda): the place and the names it reads and writes.
 */
import { readId } from '../../../../../domain/index';
import type { RootPresenter } from '../../../../root.presenter';
import { SalesKeys } from '../sales.key';

/** Prefix of this file's names — unique in the application. */
const PREFIX = 'vt';

/** Parameters: go to the address. Local code unique in THIS file. */
const P = {
  /** Venda. */
  sale: `${PREFIX}a`,
} as const;

/** Keys of `/store/sales/detail`. */
export class SaleDetailKeys extends SalesKeys {
  static override readonly place = SalesKeys.place.child('detail', async (app: RootPresenter) => {
    const { SaleDetailPresenter } = await import('./sale-detail.presenter');
    return new SaleDetailPresenter(app);
  });

  /** Venda: id positivo, ou `undefined`. */
  get sale(): number | undefined {
    return readId(this._intent.getParameterAsString(P.sale));
  }

  set sale(value: number | undefined) {
    this._intent.setParameter(P.sale, value);
  }
}
