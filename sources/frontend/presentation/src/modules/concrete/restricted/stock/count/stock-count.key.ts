/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Keys of `/store/stock/count` (Inventory count): the place and the names it reads and writes.
 */
import { readId } from '../../../../../domain/index';
import type { RootPresenter } from '../../../../root.presenter';
import { StockKeys } from '../stock.key';

/** Prefix of this file's names — unique in the application. */
const PREFIX = 'ei';

/** Parameters: go to the address. Local code unique in THIS file. */
const P = {
  /** Category. */
  category: `${PREFIX}a`,
} as const;

/** Keys of `/store/stock/count`. */
export class StockCountKeys extends StockKeys {
  static override readonly place = StockKeys.place.child('count', async (app: RootPresenter) => {
    const { StockCountPresenter } = await import('./stock-count.presenter');
    return new StockCountPresenter(app);
  });

  /** Category: positive id, or `undefined`. */
  get category(): number | undefined {
    return readId(this._intent.getParameterAsString(P.category));
  }

  set category(value: number | undefined) {
    this._intent.setParameter(P.category, value);
  }
}
