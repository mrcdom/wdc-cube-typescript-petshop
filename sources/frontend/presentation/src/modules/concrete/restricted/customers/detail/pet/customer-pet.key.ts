/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Keys de `/store/customers/detail/pet`: montagem do genérico pet-record sob a ficha do tutor.
 */
import { readChoice, readId } from '../../../../../../domain/index';
import { PET_RECORD_TABS, type PetRecordKeys, type PetRecordTab } from '../../../../../generic/pet-record/pet-record.contract';
import type { RootPresenter } from '../../../../../root.presenter';
import { CustomerDetailKeys } from '../customer-detail.key';
import type { PetRow } from 'petshop-shared-api';

/** Prefixo dos nomes deste arquivo — único no aplicativo. */
const PREFIX = 'cp';

/** Parâmetros: vão para o endereço. Código local único NESTE arquivo. */
const P = {
  /** Pet. */
  petId: `${PREFIX}a`,
  /** Aba da ficha do pet. */
  recordTab: `${PREFIX}b`,
} as const;

/** Atributos: não vão para o endereço. */
const A = {
  /** A linha do pet já em mãos (quem abriu a ficha a passa). */
  pet: `${PREFIX}c`,
} as const;

/** Keys de `/store/customers/detail/pet` (prova o contrato do genérico com `implements`). */
export class CustomerPetKeys extends CustomerDetailKeys implements PetRecordKeys {
  static override readonly place = CustomerDetailKeys.place.child('pet', async (app: RootPresenter) => {
    const { CustomerPetPresenter } = await import('./customer-pet.presenter');
    return new CustomerPetPresenter(app);
  });

  /** Pet: id positivo, ou `undefined`. */
  get petId(): number | undefined {
    return readId(this._intent.getParameterAsString(P.petId));
  }

  set petId(value: number | undefined) {
    this._intent.setParameter(P.petId, value);
  }

  /** Aba: escolha fechada; a padrão (`summary`) fica fora do endereço. */
  get recordTab(): PetRecordTab {
    return readChoice(this._intent.getParameterAsString(P.recordTab), PET_RECORD_TABS) ?? PET_RECORD_TABS[0];
  }

  set recordTab(value: PetRecordTab | undefined) {
    this._intent.setParameter(P.recordTab, value !== PET_RECORD_TABS[0] ? value : undefined);
  }

  /** A linha do pet (atributo), quando quem abriu a ficha já a tinha. */
  get pet(): PetRow | undefined {
    return this._intent.attributes.get(A.pet) as PetRow | undefined;
  }

  set pet(value: PetRow | undefined) {
    this._intent.attributes.set(A.pet, value);
  }
}
