/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Keys de `/loja/pets` (Pets): o place e os nomes que ele lê e escreve.
 */
import { SIZES, readChoice, readPage, readText, type AnimalSize } from '../../../../domain/index';
import { SPECIES_IDS, type SpeciesId } from './pet-vocabulary';
import type { RootPresenter } from '../../../root.presenter';
import type { PetsPresenter } from './pets.presenter';
import { RestrictedKeys } from '../restricted.key';

/** Prefixo dos nomes deste arquivo — único no aplicativo. */
const PREFIX = 'pe';

/** Parâmetros: vão para o endereço. Código local único NESTE arquivo. */
const P = {
  /** Busca. */
  search: `${PREFIX}a`,
  /** Espécie. */
  species: `${PREFIX}b`,
  /** Porte. */
  size: `${PREFIX}c`,
  /** Página. */
  page: `${PREFIX}d`,
  /** Visão. */
  view: `${PREFIX}e`,
} as const;

/** Atributos: não vão para o endereço. */
const A = {
  /** O conceito, dono dos parâmetros: as telas de dentro o acham por aqui. */
  concept: `${PREFIX}f`,
} as const;

/** Valores de `view` (visão). */
export const PET_VIEWS = ['cartoes', 'grade'] as const;

/** Visão. */
export type PetListView = (typeof PET_VIEWS)[number];

/** Keys de `/loja/pets`. */
export class PetsKeys extends RestrictedKeys {
  static override readonly place = RestrictedKeys.place.child('pets', async (app: RootPresenter) => {
    const { PetsPresenter } = await import('./pets.presenter');
    return new PetsPresenter(app);
  });

  /** Busca: aparado, até 80 caracteres. */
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

  /** Página: a partir de 1, com teto; o padrão (1) fica fora do endereço. */
  get page(): number {
    return readPage(this._intent.getParameterAsString(P.page));
  }

  set page(value: number) {
    this._intent.setParameter(P.page, value > 1 ? value : undefined);
  }

  /** Visão: escolha fechada. */
  get view(): PetListView {
    return readChoice(this._intent.getParameterAsString(P.view), PET_VIEWS) ?? 'cartoes';
  }

  set view(value: PetListView) {
    this._intent.setParameter(P.view, value !== 'cartoes' ? value : undefined);
  }

  /** O conceito (atributo), lido pelas telas de dentro. */
  get concept(): PetsPresenter | undefined {
    return this._intent.attributes.get(A.concept) as PetsPresenter | undefined;
  }

  set concept(value: PetsPresenter | undefined) {
    this._intent.attributes.set(A.concept, value);
  }
}
