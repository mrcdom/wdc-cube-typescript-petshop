/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Presenter of the `/store/suppliers` concept: owner of the parameters of the list and the record, siblings (concept pattern). Does not draw.
 */
import { CubePresenter, Scope, untracked, type FlipIntent } from 'wdc-cube';
import type { RootPresenter } from '../../../root.presenter';
import { SuppliersKeys } from './suppliers.key';
import { SuppliersScope } from './suppliers.scope';
import { SupplierListKeys } from './list/supplier-list.key';

/** What the concept holds (and publishes). */
export interface SuppliersWhere {
  /** Search. */
  search: string | undefined;
  /** Page. */
  page: number;
}

/** Suppliers concept: guards, checks the section and leads to the list when it is the end of the path. */
export class SuppliersPresenter extends CubePresenter<RootPresenter, SuppliersScope> {
  // In a Scope.property: a failed flip gives the value back (rule 18).
  private readonly at = Scope.property<SuppliersWhere>(this.scope, { search: undefined, page: 1 });

  constructor(app: RootPresenter) {
    super(
      app,
      untracked(() => new SuppliersScope()),
    );
  }

  override async applyParameters(intent: FlipIntent, _initialization: boolean, last: boolean): Promise<boolean> {
    const keys = new SuppliersKeys(this.app, intent);
    if (!(await keys.owner?.allowEntry('suppliers', intent))) return false;
    keys.concept = this;
    this.at({ search: keys.search, page: keys.page });
    if (last) {
      // stopping at the concept is not a state: goes to the default composition, with the intent in transit
      await this.app.flipToIntent(intent.redirect(SupplierListKeys.place));
      return false;
    }
    return true;
  }

  override publishParameters(intent: FlipIntent): void {
    const keys = new SuppliersKeys(this.app, intent);
    const at = this.at();
    keys.search = at.search;
    keys.page = at.page;
  }

  /** What the concept holds now. */
  get where(): SuppliersWhere {
    return this.at();
  }

  /** The list hands the state back to the owner before `updateHistory` (concept pattern). */
  moveTo(where: SuppliersWhere): void {
    this.at(where);
  }
}
