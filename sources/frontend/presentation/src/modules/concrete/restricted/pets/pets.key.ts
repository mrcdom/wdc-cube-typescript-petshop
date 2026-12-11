/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Keys of `/store/pets` (Pets): the place and the names it reads and writes.
 */
import { SIZES, readChoice, readPage, readText, type AnimalSize } from '../../../../domain/index';
import { SPECIES_IDS, type SpeciesId } from './pet-vocabulary';
import type { RootPresenter } from '../../../root.presenter';
import type { PetsPresenter } from './pets.presenter';
import { RestrictedKeys } from '../restricted.key';

/** Prefix of this file's names — unique in the application. */
const PREFIX = 'pe';

/** Parameters: go to the address. Local code unique in THIS file. */
const P = {
  /** Search. */
  search: `${PREFIX}a`,
  /** Species. */
  species: `${PREFIX}b`,
  /** Porte. */
  size: `${PREFIX}c`,
  /** Page. */
  page: `${PREFIX}d`,
  /** View. */
  view: `${PREFIX}e`,
} as const;

/** Attributes: do not go to the address. */
const A = {
  /** The concept, owner of the parameters: the inner screens find it through here. */
  concept: `${PREFIX}f`,
} as const;

/** Valores de `view` (visão). */
export const PET_VIEWS = ['cards', 'grid'] as const;

/** View. */
export type PetListView = (typeof PET_VIEWS)[number];

/** Keys of `/store/pets`. */
export class PetsKeys extends RestrictedKeys {
  static override readonly place = RestrictedKeys.place.child('pets', async (app: RootPresenter) => {
    const { PetsPresenter } = await import('./pets.presenter');
    return new PetsPresenter(app);
  });

  /** Search: trimmed, up to 80 characters. */
  get search(): string | undefined {
    return readText(this._intent.getParameterAsString(P.search));
  }

  set search(value: string | undefined) {
    this._intent.setParameter(P.search, value);
  }

  /** Espécie: escolha fechada (as espécies atendidas). */
  get species(): SpeciesId | undefined {
    return readChoice(this._intent.getParameterAsString(P.species), SPECIES_IDS);
  }

  set species(value: SpeciesId | undefined) {
    this._intent.setParameter(P.species, value);
  }

  /** Porte: escolha fechada (vocabulário do domínio). */
  get size(): AnimalSize | undefined {
    return readChoice(this._intent.getParameterAsString(P.size), SIZES);
  }

  set size(value: AnimalSize | undefined) {
    this._intent.setParameter(P.size, value);
  }

  /** Page: from 1, with a ceiling; the default (1) stays out of the address. */
  get page(): number {
    return readPage(this._intent.getParameterAsString(P.page));
  }

  set page(value: number) {
    this._intent.setParameter(P.page, value > 1 ? value : undefined);
  }

  /** Visão: escolha fechada. */
  get view(): PetListView {
    return readChoice(this._intent.getParameterAsString(P.view), PET_VIEWS) ?? 'cards';
  }

  set view(value: PetListView) {
    this._intent.setParameter(P.view, value !== 'cards' ? value : undefined);
  }

  /** The concept (attribute), read by the inner screens. */
  get concept(): PetsPresenter | undefined {
    return this._intent.attributes.get(A.concept) as PetsPresenter | undefined;
  }

  set concept(value: PetsPresenter | undefined) {
    this._intent.attributes.set(A.concept, value);
  }
}
