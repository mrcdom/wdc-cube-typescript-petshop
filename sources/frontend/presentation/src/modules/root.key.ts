/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The root keys and the base of all the pet shop keys.
 *
 * Each keys class declares its own place from the place of the keys it extends
 * (`static readonly place = Parent.place.child('segment', factory)`): the classes are the tree of places.
 * The NAMES of parameters and attributes live in each keys file, in a local table (`P`, `A`), and
 * every name starts with the file's two-letter PREFIX, unique in the application (rule 9). The
 * `key-names.test.ts` test enforces the rule.
 */
import { CubeKeys, Place, type ScopeSlot } from 'wdc-cube';
import type { RootPresenter } from './root.presenter';

/** Prefix of this file's names — unique in the application. */
const PREFIX = 'rt';

/**
 * The composition slots: the only name repeated on purpose. Each level of the path takes on the
 * visual parenthood and rewrites the SAME name for the next level to fit where it decides —
 * that is why each presenter reads the slot on every call.
 */
const A = {
  /** Where the level below publishes the scope (the body of the level above). */
  parentSlot: `${PREFIX}a`,
  /** Where a dialog place publishes the scope (the root's modal layer). */
  dialogSlot: `${PREFIX}b`,
} as const;

/** Root keys: the root place and the slots. */
export class RootKeys extends CubeKeys<RootPresenter> {
  static readonly place = Place.ROOT;

  /** Body slot, offered by the level above. */
  get parentSlot(): ScopeSlot {
    return this._intent.getScopeSlot(A.parentSlot);
  }

  set parentSlot(value: ScopeSlot) {
    this._intent.setScopeSlot(A.parentSlot, value);
  }

  /** Dialogs slot (modal layer), offered by the root. */
  get dialogSlot(): ScopeSlot {
    return this._intent.getScopeSlot(A.dialogSlot);
  }

  set dialogSlot(value: ScopeSlot) {
    this._intent.setScopeSlot(A.dialogSlot, value);
  }
}
