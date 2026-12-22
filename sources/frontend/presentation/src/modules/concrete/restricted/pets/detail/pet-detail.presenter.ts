/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Mount of the pet-record in the pets concept: sibling of the list, in the shell's body. Registering a new
 * pet chooses the customer (on-demand picker).
 */
import { t } from '../../../../../i18n/i18n';
import { PetRecordPresenter } from '../../../../generic/pet-record/pet-record.presenter';
import type { PetRecordMount } from '../../../../generic/pet-record/pet-record.contract';
import { CustomerDetailKeys } from '../../customers/detail/customer-detail.key';
import { PetListKeys } from '../list/pet-list.key';
import { PetDetailKeys } from './pet-detail.key';

const MOUNT: PetRecordMount = {
  get origin() {
    return t('sections.pets');
  },
  keys: (app, intent) => new PetDetailKeys(app, intent),
  back: async (app) => {
    await new PetListKeys(app).flip({ replace: true }); // in place of the record, as Back would
  },
  customerOf: () => undefined,
  hostOf: () => undefined,
  openCustomer: async (app, customerId) => {
    const keys = new CustomerDetailKeys(app);
    keys.customer = customerId;
    keys.tab = 'pets';
    await keys.flip();
  },
};

/** Pet record opened from the pet list. */
export class PetDetailPresenter extends PetRecordPresenter {
  protected override get mount(): PetRecordMount {
    return MOUNT;
  }
}
