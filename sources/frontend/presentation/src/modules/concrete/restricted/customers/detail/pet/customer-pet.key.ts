/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Keys of `/store/customers/detail/pet`: mount of the generic pet-record under the customer record.
 */
import { readChoice, readId } from '../../../../../../domain/index';
import { PET_RECORD_TABS, type PetRecordKeys, type PetRecordTab } from '../../../../../generic/pet-record/pet-record.contract';
import type { RootPresenter } from '../../../../../root.presenter';
import { CustomerDetailKeys } from '../customer-detail.key';
import type { PetRow } from 'petshop-shared-api';

/** Prefix of this file's names — unique in the application. */
const PREFIX = 'cp';

/** Parameters: go to the address. Local code unique in THIS file. */
const P = {
  /** Pet. */
  petId: `${PREFIX}a`,
  /** Tab of the pet record. */
  recordTab: `${PREFIX}b`,
} as const;

/** Attributes: do not go to the address. */
const A = {
  /** The pet row already at hand (whoever opened the record passes it). */
  pet: `${PREFIX}c`,
} as const;

/** Keys of `/store/customers/detail/pet` (proves the generic contract with `implements`). */
export class CustomerPetKeys extends CustomerDetailKeys implements PetRecordKeys {
  static override readonly place = CustomerDetailKeys.place.child('pet', async (app: RootPresenter) => {
    const { CustomerPetPresenter } = await import('./customer-pet.presenter');
    return new CustomerPetPresenter(app);
  });

  /** Pet: positive id, or `undefined`. */
  get petId(): number | undefined {
    return readId(this._intent.getParameterAsString(P.petId));
  }

  set petId(value: number | undefined) {
    this._intent.setParameter(P.petId, value);
  }

  /** Tab: closed choice; the default (`summary`) stays out of the address. */
  get recordTab(): PetRecordTab {
    return readChoice(this._intent.getParameterAsString(P.recordTab), PET_RECORD_TABS) ?? PET_RECORD_TABS[0];
  }

  set recordTab(value: PetRecordTab | undefined) {
    this._intent.setParameter(P.recordTab, value !== PET_RECORD_TABS[0] ? value : undefined);
  }

  /** The pet row (attribute), when whoever opened the record already had it. */
  get pet(): PetRow | undefined {
    return this._intent.attributes.get(A.pet) as PetRow | undefined;
  }

  set pet(value: PetRow | undefined) {
    this._intent.attributes.set(A.pet, value);
  }
}
