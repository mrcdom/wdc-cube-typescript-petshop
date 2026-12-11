/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Keys de `/store/pets/detail`: montagem do genérico pet-record no conceito de pets.
 */
import { readChoice, readId } from '../../../../../domain/index';
import { PET_RECORD_TABS, type PetRecordKeys, type PetRecordTab } from '../../../../generic/pet-record/pet-record.contract';
import type { RootPresenter } from '../../../../root.presenter';
import { PetsKeys } from '../pets.key';
import type { PetRow } from 'petshop-shared-api';

/** Prefix of this file's names — unique in the application. */
const PREFIX = 'pf';

/** Parameters: go to the address. Local code unique in THIS file. */
const P = {
  /** Pet. */
  petId: `${PREFIX}a`,
  /** Aba da ficha do pet. */
  recordTab: `${PREFIX}b`,
} as const;

/** Attributes: do not go to the address. */
const A = {
  /** A linha do pet já em mãos (quem abriu a ficha a passa). */
  pet: `${PREFIX}c`,
} as const;

/** Keys de `/store/pets/detail` (prova o contrato do genérico com `implements`). */
export class PetDetailKeys extends PetsKeys implements PetRecordKeys {
  static override readonly place = PetsKeys.place.child('detail', async (app: RootPresenter) => {
    const { PetDetailPresenter } = await import('./pet-detail.presenter');
    return new PetDetailPresenter(app);
  });

  /** Pet: positive id, or `undefined`. */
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
