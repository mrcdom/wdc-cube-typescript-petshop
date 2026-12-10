/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Montagem do pet-record no conceito de pets: irmã da lista, no corpo da casca. O cadastro de um pet
 * novo escolhe o tutor (seletor sob demanda).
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
    await new PetListKeys(app).flip();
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

/** Ficha do pet aberta da lista de pets. */
export class PetDetailPresenter extends PetRecordPresenter {
  protected override get mount(): PetRecordMount {
    return MOUNT;
  }
}
