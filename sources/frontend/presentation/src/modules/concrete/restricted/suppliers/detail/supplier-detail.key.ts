/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Keys of `/store/suppliers/detail` (Supplier record): the place and the names it reads and writes.
 * Without a supplier, the record is for creation.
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
  /** The record: the order dialog notifies it after saving (`refreshOrders`). */
  screen: `${PREFIX}b`,
} as const;

/** Keys of `/store/suppliers/detail`. */
export class SupplierDetailKeys extends SuppliersKeys {
  static override readonly place = SuppliersKeys.place.child('detail', async (app: RootPresenter) => {
    const { SupplierDetailPresenter } = await import('./supplier-detail.presenter');
    return new SupplierDetailPresenter(app);
  });

  /** Supplier: positive id, or `undefined` (creation). */
  get supplier(): number | undefined {
    return readId(this._intent.getParameterAsString(P.supplier));
  }

  set supplier(value: number | undefined) {
    this._intent.setParameter(P.supplier, value);
  }

  /** The record (attribute), read by the order dialog. */
  get screen(): SupplierDetailPresenter | undefined {
    return this._intent.attributes.get(A.screen) as SupplierDetailPresenter | undefined;
  }

  set screen(value: SupplierDetailPresenter | undefined) {
    this._intent.attributes.set(A.screen, value);
  }
}
