/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Scope of the "Pedigree" tab of the pet record: the pet and the ancestors (up to the great-grandparents) and the offspring.
 */
import { Observable, observe, Scope } from 'wdc-cube';

/** A tree node (data for display; the view builds the widget's tree). */
export interface PedigreeItem {
  /** Identity of the node IN THE TREE (the path: `p`, `p.father`, `p.father.mother`): the same animal may appear twice. */
  key: string;
  /** Pet id, or `undefined` (unknown ancestor). */
  petId: number | undefined;
  /** "Pai", "Mãe", "Avô paterno"... (empty at the root). */
  role: string;
  name: string;
  /** "Labrador · 2019". */
  detail: string;
  sex: 'M' | 'F';
  photoUrl: string;
  /** Father and mother, in this order (the unknown ones come as an empty node up to the 1st generation). */
  parents: PedigreeItem[];
}

/** An offspring. */
export interface OffspringItem {
  petId: number;
  name: string;
  detail: string;
  photoUrl: string;
}

/** "Pedigree" tab. */
@Observable
export class PetPedigreeTabScope extends Scope {
  @observe() tree?: PedigreeItem;
  @observe() offspring: OffspringItem[] = [];
  @observe() loading = false;
  @observe() error?: string;
  /** Known ancestors (without the pet itself). */
  @observe() knownCount = 0;

  /** Opens another pet in the record (an ancestor or offspring). */
  onOpenPet = Scope.ASYNC_ACTION_NUMBER;
  onRetry = Scope.ASYNC_ACTION;
}
