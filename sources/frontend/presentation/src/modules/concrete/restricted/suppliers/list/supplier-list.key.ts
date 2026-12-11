/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Keys of `/store/suppliers/list` (Suppliers): the place. The search and the page belong to the concept.
 */
import type { RootPresenter } from '../../../../root.presenter';
import { SuppliersKeys } from '../suppliers.key';

// No names of its own; prefix reserved in the plan: 'fl'.

/** Keys of `/store/suppliers/list`. */
export class SupplierListKeys extends SuppliersKeys {
  static override readonly place = SuppliersKeys.place.child('list', async (app: RootPresenter) => {
    const { SupplierListPresenter } = await import('./supplier-list.presenter');
    return new SupplierListPresenter(app);
  });
}
