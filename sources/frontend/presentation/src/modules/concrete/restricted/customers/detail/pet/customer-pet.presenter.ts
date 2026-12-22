/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Mount of the pet-record under the customer record: draws itself in the slot the record offers, registers pets
 * already with the record's customer and notifies the record when it saves (it reloads the pets tab).
 */
import { t } from '../../../../../../i18n/i18n';
import { PetRecordPresenter } from '../../../../../generic/pet-record/pet-record.presenter';
import type { PetRecordMount } from '../../../../../generic/pet-record/pet-record.contract';
import { CustomerDetailKeys } from '../customer-detail.key';
import { CustomerPetKeys } from './customer-pet.key';

const MOUNT: PetRecordMount = {
  get origin() {
    return t('customers.detail.petOrigin');
  },
  keys: (app, intent) => new CustomerPetKeys(app, intent),
  back: async (app) => {
    // back to the customer record, on the pets tab (where a pet is opened from)
    const keys = new CustomerDetailKeys(app);
    keys.tab = 'pets';
    await keys.flip({ replace: true }); // closing: in place of the pet record, as Back would
  },
  customerOf: (app, intent) => new CustomerPetKeys(app, intent).customer,
  hostOf: (app, intent) => new CustomerPetKeys(app, intent).detail,
  openCustomer: undefined, // the customer record is already around
};

/** Pet record opened from the customer record. */
export class CustomerPetPresenter extends PetRecordPresenter {
  protected override get mount(): PetRecordMount {
    return MOUNT;
  }
}
