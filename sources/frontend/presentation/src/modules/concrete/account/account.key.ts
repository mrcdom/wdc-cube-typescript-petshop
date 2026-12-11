/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Keys of `/account`: the public account concept (sign in, recover the password).
 */
import type { RootPresenter } from '../../root.presenter';
import { RootKeys } from '../../root.key';

// No names of its own for now; prefix reserved in the plan: 'co'.

/** Keys of `/account`. */
export class AccountKeys extends RootKeys {
  static override readonly place = RootKeys.place.child('account', async (app: RootPresenter) => {
    const { AccountPresenter } = await import('./account.presenter');
    return new AccountPresenter(app);
  });
}
