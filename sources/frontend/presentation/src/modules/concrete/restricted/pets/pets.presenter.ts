/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Presenter of the `/store/pets` concept: owner of the parameters of the list and the record, siblings (concept pattern). Does not draw.
 */
import { CubePresenter, Scope, untracked, type FlipIntent } from 'wdc-cube';
import { type AnimalSize } from '../../../../domain/index';
import type { RootPresenter } from '../../../root.presenter';
import { PetsKeys, type PetListView } from './pets.key';
import type { SpeciesId } from './pet-vocabulary';
import { PetsScope } from './pets.scope';
import { PetListKeys } from './list/pet-list.key';

/** What the concept holds (and publishes). */
export interface PetsWhere {
  /** Search. */
  search: string | undefined;
  /** Species. */
  species: SpeciesId | undefined;
  /** Size. */
  size: AnimalSize | undefined;
  /** Page. */
  page: number;
  /** View. */
  view: PetListView;
}

/** Pets concept: guards, checks the section and leads to the list when it is the end of the path. */
export class PetsPresenter extends CubePresenter<RootPresenter, PetsScope> {
  // In a Scope.property: a failed flip gives the value back (rule 18).
  private readonly at = Scope.property<PetsWhere>(this.scope, { search: undefined, species: undefined, size: undefined, page: 1, view: 'cards' });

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
      // stopping at the concept is not a state: goes to the default composition, with the intent in transit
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

  /** What the concept holds now. */
  get where(): PetsWhere {
    return this.at();
  }

  /** The list hands the state back to the owner before `updateHistory` (concept pattern). */
  moveTo(where: PetsWhere): void {
    this.at(where);
  }
}
