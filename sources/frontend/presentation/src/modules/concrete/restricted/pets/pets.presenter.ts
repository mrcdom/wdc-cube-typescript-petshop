/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Presenter do conceito `/loja/pets`: dono dos parâmetros da lista e da ficha, irmãs (padrão do conceito). Não desenha.
 */
import { CubePresenter, Scope, untracked, type FlipIntent } from 'wdc-cube';
import { type AnimalSize } from '../../../../domain/index';
import type { RootPresenter } from '../../../root.presenter';
import { PetsKeys, type PetListView } from './pets.key';
import type { SpeciesId } from './pet-vocabulary';
import { PetsScope } from './pets.scope';
import { PetListKeys } from './list/pet-list.key';

/** O que o conceito guarda (e publica). */
export interface PetsWhere {
  /** Busca. */
  search: string | undefined;
  /** Espécie. */
  species: SpeciesId | undefined;
  /** Porte. */
  size: AnimalSize | undefined;
  /** Página. */
  page: number;
  /** Visão. */
  view: PetListView;
}

/** Conceito pets: guarda, checa a seção e leva à lista quando é o fim do caminho. */
export class PetsPresenter extends CubePresenter<RootPresenter, PetsScope> {
  // Num Scope.property: um flip que falha devolve o valor (regra 18).
  private readonly at = Scope.property<PetsWhere>(this.scope, { search: undefined, species: undefined, size: undefined, page: 1, view: 'cartoes' });

  constructor(app: RootPresenter) {
    super(
      app,
      untracked(() => new PetsScope()),
    );
  }

  override async applyParameters(intent: FlipIntent, _initialization: boolean, last: boolean): Promise<boolean> {
    const keys = new PetsKeys(this.app, intent);
    if (!(await keys.owner?.allowEntry('pets', intent))) return false;
    keys.concept = this;
    this.at({ search: keys.search, species: keys.species, size: keys.size, page: keys.page, view: keys.view });
    if (last) {
      // parar no conceito não é um estado: vai à composição padrão, com a intenção em trânsito
      await this.app.flipToIntent(intent.redirect(PetListKeys.place));
      return false;
    }
    return true;
  }

  override publishParameters(intent: FlipIntent): void {
    const keys = new PetsKeys(this.app, intent);
    const at = this.at();
    keys.search = at.search;
    keys.species = at.species;
    keys.size = at.size;
    keys.page = at.page;
    keys.view = at.view;
  }

  /** O que o conceito guarda agora. */
  get where(): PetsWhere {
    return this.at();
  }

  /** A lista devolve o estado ao dono antes de `updateHistory` (padrão do conceito). */
  moveTo(where: PetsWhere): void {
    this.at(where);
  }
}
