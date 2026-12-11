/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Keys of `/store/services/new` (New service): the place. No names of its own; the screen below comes through the
 * attribute of the services keys (`screen`).
 */
import type { RootPresenter } from '../../../../root.presenter';
import { ServicesKeys } from '../services.key';

// No names of its own; prefix reserved in the plan: 'sn'.

/** Keys of `/store/services/new`. */
export class ServiceNewKeys extends ServicesKeys {
  static override readonly place = ServicesKeys.place.child('new', async (app: RootPresenter) => {
    const { ServiceNewPresenter } = await import('./service-new.presenter');
    return new ServiceNewPresenter(app);
  });
}
