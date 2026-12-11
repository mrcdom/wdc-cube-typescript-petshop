/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Keys de `/store/stock/count` (Inventário): o place e os nomes que ele lê e escreve.
 */
import { readId } from '../../../../../domain/index';
import type { RootPresenter } from '../../../../root.presenter';
import { StockKeys } from '../stock.key';

/** Prefixo dos nomes deste arquivo — único no aplicativo. */
const PREFIX = 'ei';

/** Parâmetros: vão para o endereço. Código local único NESTE arquivo. */
const P = {
  /** Categoria. */
  category: `${PREFIX}a`,
} as const;

/** Keys de `/store/stock/count`. */
export class StockCountKeys extends StockKeys {
  static override readonly place = StockKeys.place.child('count', async (app: RootPresenter) => {
    const { StockCountPresenter } = await import('./stock-count.presenter');
    return new StockCountPresenter(app);
  });

  /** Categoria: id positivo, ou `undefined`. */
  get category(): number | undefined {
    return readId(this._intent.getParameterAsString(P.category));
  }

  set category(value: number | undefined) {
    this._intent.setParameter(P.category, value);
  }
}
