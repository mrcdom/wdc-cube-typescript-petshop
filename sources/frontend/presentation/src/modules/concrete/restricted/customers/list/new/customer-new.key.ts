/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Keys of `/store/customers/list/new` (New customer): the place and the names it reads and writes.
 */
import type { RootPresenter } from '../../../../../root.presenter';
import { CustomerListKeys } from '../customer-list.key';

// No names of its own for now; prefix reserved in the plan: 'cn'.

/** Keys of `/store/customers/list/new`. */
export class CustomerNewKeys extends CustomerListKeys {
  static override readonly place = CustomerListKeys.place.child('new', async (app: RootPresenter) => {
    const { CustomerNewPresenter } = await import('./customer-new.presenter');
    return new CustomerNewPresenter(app);
  });
}
