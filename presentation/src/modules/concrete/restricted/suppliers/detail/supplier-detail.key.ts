/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Keys de `/loja/fornecedores/ficha` (Ficha do fornecedor): o place e os nomes que ele lê e escreve.
 * Sem fornecedor, a ficha é de inclusão.
 */
import { readId } from '../../../../../domain/index';
import type { RootPresenter } from '../../../../root.presenter';
import { SuppliersKeys } from '../suppliers.key';
import type { SupplierDetailPresenter } from './supplier-detail.presenter';

/** Prefixo dos nomes deste arquivo — único no aplicativo. */
const PREFIX = 'ff';

/** Parâmetros: vão para o endereço. Código local único NESTE arquivo. */
const P = {
  /** Fornecedor. */
  supplier: `${PREFIX}a`,
} as const;

/** Atributos: não vão para o endereço. */
const A = {
  /** A ficha: o diálogo de pedido a avisa depois de gravar (`refreshOrders`). */
  screen: `${PREFIX}b`,
} as const;

/** Keys de `/loja/fornecedores/ficha`. */
export class SupplierDetailKeys extends SuppliersKeys {
  static override readonly place = SuppliersKeys.place.child('ficha', async (app: RootPresenter) => {
    const { SupplierDetailPresenter } = await import('./supplier-detail.presenter');
    return new SupplierDetailPresenter(app);
  });

  /** Fornecedor: id positivo, ou `undefined` (inclusão). */
  get supplier(): number | undefined {
    return readId(this._intent.getParameterAsString(P.supplier));
  }

  set supplier(value: number | undefined) {
    this._intent.setParameter(P.supplier, value);
  }

  /** A ficha (atributo), lida pelo diálogo de pedido. */
  get screen(): SupplierDetailPresenter | undefined {
    return this._intent.attributes.get(A.screen) as SupplierDetailPresenter | undefined;
  }

  set screen(value: SupplierDetailPresenter | undefined) {
    this._intent.attributes.set(A.screen, value);
  }
}
