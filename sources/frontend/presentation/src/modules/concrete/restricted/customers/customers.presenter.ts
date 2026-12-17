/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Presenter of the `/store/customers` concept: owner of the parameters of the list and the record, siblings (concept pattern). Does not draw.
 */
import { CubePresenter, Scope, untracked, type FlipIntent } from 'wdc-cube';
import { type SortTerm } from '../../../../domain/index';
import type { RootPresenter } from '../../../root.presenter';
import { CustomersKeys } from './customers.key';
import type { CustomerStatus } from './customers-table';
import { CustomersScope } from './customers.scope';
import { CustomerListKeys } from './list/customer-list.key';

/** What the concept holds (and publishes). */
export interface CustomersWhere {
  /** Search. */
  search: string | undefined;
  /** Page. */
  page: number;
  /** Order. */
  sort: SortTerm[];
  /** Situation. */
  status: CustomerStatus | undefined;
  /** Unit. */
  unit: number | undefined;
}

/** Customers concept: guards, checks the section and leads to the list when it is the end of the path. */
export class CustomersPresenter extends CubePresenter<RootPresenter, CustomersScope> {
  // In a Scope.property: a failed flip gives the value back (rule 18).
  private readonly at = Scope.property<CustomersWhere>(this.scope, { search: undefined, page: 1, sort: [], status: undefined, unit: undefined });

  constructor(app: RootPresenter) {
    super(
      app,
      untracked(() => new CustomersScope()),
    );
  }

  override async applyParameters(intent: FlipIntent, _initialization: boolean, last: boolean): Promise<boolean> {
    const keys = new CustomersKeys(this.app, intent);
    if (!(await keys.owner?.allowEntry('customers', intent))) return false;
    keys.concept = this;
    this.at({ search: keys.search, page: keys.page, sort: keys.sort, status: keys.status, unit: keys.unitFilter });
    if (last) {
      // stopping at the concept is not a state: goes to the default composition, with the intent in transit
      await this.app.flipToIntent(intent.redirect(CustomerListKeys.place));
      return false;
    }
    return true;
  }

  override publishParameters(intent: FlipIntent): void {
    const keys = new CustomersKeys(this.app, intent);
    const at = this.at();
    keys.search = at.search;
    keys.page = at.page;
    keys.sort = at.sort;
    keys.status = at.status;
    keys.unitFilter = at.unit;
  }

  /** What the concept holds now. */
  get where(): CustomersWhere {
    return this.at();
  }

  /** The list hands the state back to the owner before `updateHistory` (concept pattern). */
  moveTo(where: CustomersWhere): void {
    this.at(where);
  }
}
