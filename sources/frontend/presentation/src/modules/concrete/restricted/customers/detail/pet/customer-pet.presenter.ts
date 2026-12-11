/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Montagem do pet-record sob a ficha do tutor: desenha-se no slot que a ficha oferece, cadastra pets
 * já com o tutor da ficha e avisa a ficha quando salva (ela recarrega a aba de pets).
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
    // de volta à ficha do tutor, na aba de pets (de onde se abre um pet)
    const keys = new CustomerDetailKeys(app);
    keys.tab = 'pets';
    await keys.flip();
  },
  customerOf: (app, intent) => new CustomerPetKeys(app, intent).customer,
  hostOf: (app, intent) => new CustomerPetKeys(app, intent).detail,
  openCustomer: undefined, // a ficha do tutor já está em volta
};

/** Ficha do pet aberta da ficha do tutor. */
export class CustomerPetPresenter extends PetRecordPresenter {
  protected override get mount(): PetRecordMount {
    return MOUNT;
  }
}
