/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Keys de `/loja/vendas/detalhe` (Venda): o place e os nomes que ele lê e escreve.
 */
import { readId } from '../../../../../domain/index';
import type { RootPresenter } from '../../../../root.presenter';
import { SalesKeys } from '../sales.key';

/** Prefixo dos nomes deste arquivo — único no aplicativo. */
const PREFIX = 'vt';

/** Parâmetros: vão para o endereço. Código local único NESTE arquivo. */
const P = {
  /** Venda. */
  sale: `${PREFIX}a`,
} as const;

/** Keys de `/loja/vendas/detalhe`. */
export class SaleDetailKeys extends SalesKeys {
  static override readonly place = SalesKeys.place.child('detalhe', async (app: RootPresenter) => {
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
