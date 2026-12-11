/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Keys of `/store/suppliers/detail` (Ficha do fornecedor): the place and the names it reads and writes.
 * Sem fornecedor, a ficha é de inclusão.
 */
import { readId } from '../../../../../domain/index';
import type { RootPresenter } from '../../../../root.presenter';
import { SuppliersKeys } from '../suppliers.key';
import type { SupplierDetailPresenter } from './supplier-detail.presenter';

/** Prefix of this file's names — unique in the application. */
const PREFIX = 'ff';

/** Parameters: go to the address. Local code unique in THIS file. */
const P = {
  /** Fornecedor. */
  supplier: `${PREFIX}a`,
} as const;

/** Attributes: do not go to the address. */
const A = {
  /** A ficha: o diálogo de pedido a avisa depois de gravar (`refreshOrders`). */
  screen: `${PREFIX}b`,
} as const;

/** Keys of `/store/suppliers/detail`. */
export class SupplierDetailKeys extends SuppliersKeys {
  static override readonly place = SuppliersKeys.place.child('detail', async (app: RootPresenter) => {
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
