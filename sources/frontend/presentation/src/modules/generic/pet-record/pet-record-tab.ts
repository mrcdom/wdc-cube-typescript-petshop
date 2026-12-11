/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The contract of the pet record's tabs (dedicated children, pattern 9.1): each tab extends
 * `ChildPresenter<PetRecordPresenter, ...>` and implements this contract. The record is the owner — it creates and
 * keeps each tab, and delegates to it its part of `applyParameters` and `publishParameters`; the tab is
 * released with the record (the base takes care of that) or, when the record discards it, after the flip commits.
 * Which tab is active is a parameter of the mount (`pfb`/`cpb`), never a place.
 */
import type { Scope } from 'wdc-cube';
import type { PetRecordKeys } from './pet-record.contract';
import type { PetRow } from 'petshop-shared-api';

/** What a tab offers the record. */
export interface PetRecordTabPresenter<S extends Scope = Scope> {
  readonly scope: S;
  /** Establishes (or reestablishes) the tab's state from the mount's keys. */
  applyParameters(keys: PetRecordKeys, initialization: boolean): Promise<void>;
  /** The tab's minimal identity (the tabs have no parameter of their own). */
  publishParameters(keys: PetRecordKeys): void;
  /** The pet loaded (or reloaded, or saved) by the record. */
  showPet(pet: PetRow): void;
  /** Releases what it needs to (timer, request) and calls `super.release()`. */
  release(): void;
}
