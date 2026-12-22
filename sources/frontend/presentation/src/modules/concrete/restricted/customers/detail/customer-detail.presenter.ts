/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Presenter of `/store/customers/detail` (Customer record): the customer header and the tabs (dedicated
 * children, pattern 9.2: the active tab is a parameter, `cfb`). Offers an inner slot to the pet record
 * (`detail/pet`, mount of the generic one), which draws itself in place of the tabs.
 */
import { t } from '../../../../../i18n/i18n';
import { CubePresenter, Scope, untracked, type FlipIntent, type ScopeSlot } from 'wdc-cube';
import { ApiError } from '../../../../../domain/index';
import { CustomerImageGet } from 'petshop-shared-api';
import type { RootPresenter } from '../../../../root.presenter';
import { customerRowFields } from '../customers-table';
import { CustomerListKeys } from '../list/customer-list.key';
import { CustomerDataTabPresenter } from './customer-data-tab.presenter';
import { CustomerDetailKeys, type CustomerTab } from './customer-detail.key';
import { CustomerDetailScope } from './customer-detail.scope';
import { CustomerHistoryTabPresenter } from './customer-history-tab.presenter';
import { CustomerPetsTabPresenter } from './customer-pets-tab.presenter';
import type { CustomerTabPresenter } from './customer-tab';
import { CustomerDeleteKeys } from './delete/customer-delete.key';
import { CustomerPetKeys } from './pet/customer-pet.key';
import { apiSession } from '../../../../../infra/index';
import { CustomerGet, type CustomerRow } from 'petshop-shared-api';

/** Profiles that delete customers. */
const DELETERS = ['manager', 'receptionist'];

/** Customer record screen. */
export class CustomerDetailPresenter extends CubePresenter<RootPresenter, CustomerDetailScope> {
  private readonly childSlot: ScopeSlot = (scope) => {
    this.scope.child = scope ?? undefined;
  };
  // The live tabs: all of them stay (going back to a tab is instant). In a Scope.property, replaced and never
  // changed in place: a failed flip gives the map back (rule 18). The tabs are ChildPresenter: they leave
  // with the record without a loop in release.
  private readonly tabs = Scope.property(this.scope, new Map<CustomerTab, CustomerTabPresenter>());
  /** Which customer the header at hand (or in progress) belongs to. */
  private loadedFor: number | undefined;
  /** The customer at hand (in a Scope.property: the failed flip gives it back, rule 18). */
  private readonly row = Scope.property<CustomerRow | undefined>(this.scope, undefined);

  constructor(app: RootPresenter) {
    // outside the journal: see NEW_SCOPE_NOTE in modules/links.ts
    super(
      app,
      untracked(() => new CustomerDetailScope()),
    );
  }

  override async applyParameters(intent: FlipIntent, initialization: boolean, last: boolean): Promise<boolean> {
    const keys = new CustomerDetailKeys(this.app, intent);
    // on every call: the level above decides the slot (rule 1); in a local, because the same name is passed
    // on, to the level below (keys.parentSlot = this.childSlot)
    const parentSlot = keys.parentSlot;
    if (initialization) {
      this.scope.onSelectTab = this.action(this.onSelectTab);
      this.scope.onBack = this.action(this.onBack);
      this.scope.onDelete = this.action(this.onDelete);
      this.scope.onRetry = this.action(this.onRetry);
      this.scope.canDelete = DELETERS.includes(this.app.session?.user.profile ?? '');
    }

    const customerId = keys.customer;
    this.scope.customer = customerId;
    if (customerId === undefined) {
      this.scope.error = t('customers.detail.missing');
    } else if (customerId !== this.loadedFor) {
      // another customer: the header comes from the clicked row, if any; the rest arrives later. The previous
      // customer's tabs leave (released when the flip commits) and the new one's are born empty.
      const row = keys.row?.id === customerId ? keys.row : undefined;
      this.row(row);
      this.showHeader(row);
      this.scope.error = undefined; // the failure was the previous customer's
      if (this.loadedFor !== undefined) {
        const old = [...this.tabs().values()];
        this.tabs(new Map());
        this.afterCommit(() => old.forEach((tab) => tab.release()));
      }
      this.afterCommit(() => this.load(customerId));
    }

    parentSlot(this.scope);
    await this.activate(keys.tab, keys);

    // the inner slot belongs only to the pet record; a dialog of the record does not use it, and the pet record leaves it
    if (!intent.place.contains(CustomerPetKeys.place)) this.childSlot(undefined);
    if (!last) {
      keys.parentSlot = this.childSlot;
      keys.detail = this;
    }
    return true;
  }

  override publishParameters(intent: FlipIntent): void {
    const keys = new CustomerDetailKeys(this.app, intent);
    keys.customer = this.scope.customer;
    keys.tab = this.scope.tab;
    this.tabs().get(this.scope.tab)?.publishParameters(keys);
  }

  /** The record's customer. */
  get customerId(): number | undefined {
    return this.scope.customer;
  }

  /** The customer changed (saved on the Data tab): the header and the tabs follow. Writes directly (the caller's turn). */
  showCustomer(row: CustomerRow): void {
    this.row(row);
    this.showHeader(row);
    for (const tab of this.tabs().values()) tab.showCustomer(row);
  }

  /**
   * A pet of the customer was saved (by the pet record, from inside one of its actions): reloads the pets and the
   * header count, side by side and each in a load of its own — the record's save does not wait for them. Going back
   * without saving does not call it (rule 17).
   */
  petSaved(): void {
    (this.tabs().get('pets') as CustomerPetsTabPresenter | undefined)?.refresh();
    const id = this.scope.customer;
    if (id !== undefined) this.load(id, true);
  }

  // :: Actions

  protected async onSelectTab(tab: CustomerTab): Promise<void> {
    if (tab === this.scope.tab && !this.scope.child) return;
    // with the pet record open, the tab leads back to the customer record (another place)
    if (this.scope.child) {
      const keys = new CustomerDetailKeys(this.app);
      keys.tab = tab;
      await keys.flip({ replace: true }); // closes the pet record: in place of it, as Back would
      return;
    }
    await this.activate(tab, new CustomerDetailKeys(this.app)); // same place: no flip
    // a tab is no stop of its own for Back: the record is one entry, written over
    this.updateHistory({ replace: true });
  }

  protected async onBack(): Promise<void> {
    await new CustomerListKeys(this.app).flip({ replace: true }); // back to the list: in place of the record, as Back would
  }

  protected async onDelete(): Promise<void> {
    await new CustomerDeleteKeys(this.app).flip();
  }

  protected async onRetry(): Promise<void> {
    const id = this.scope.customer;
    if (id !== undefined) this.load(id);
  }

  // :: Tabs

  private async activate(tab: CustomerTab, keys: CustomerDetailKeys): Promise<void> {
    let presenter = this.tabs().get(tab);
    const created = !presenter;
    if (!presenter) {
      presenter = this.createTab(tab);
      const tabs = new Map(this.tabs()); // replaced, never changed in place
      tabs.set(tab, presenter);
      this.tabs(tabs);
      const row = this.row();
      if (row) presenter.showCustomer(row);
    }
    this.scope.tab = tab;
    await presenter.applyParameters(keys, created);
    this.scope.tabBody = presenter.scope;
  }

  private createTab(tab: CustomerTab): CustomerTabPresenter {
    switch (tab) {
      case 'pets':
        return new CustomerPetsTabPresenter(this);
      case 'history':
        return new CustomerHistoryTabPresenter(this);
      default:
        return new CustomerDataTabPresenter(this);
    }
  }

  // :: Loading the customer

  /**
   * Fetches the customer (the header and the tabs that show it), an action whose answer comes in a keyed deliver
   * (rule 19): the loading state is written in its turn — the caller's, from inside an action; one of its own, from
   * `afterCommit` — the record stays clickable while the request is on its way, and the last load asked for wins (an
   * older answer, or its failure, is dropped). `quiet`: a refresh of the record already on screen — no loading state,
   * and a failure is reported while the record stays as it is.
   */
  private readonly load = this.action((customerId: number, quiet = false): void => {
    this.loadedFor = customerId;
    if (!quiet) this.scope.loading = true;
    void this.deliver(
      'customer',
      () => new CustomerGet({ id: customerId }).run(apiSession()).then((o) => o.customer),
      (row) => {
        this.scope.loading = false;
        this.scope.error = undefined;
        this.showCustomer(row);
      },
      (caught) => {
        if (quiet) throw caught;
        this.fail(caught);
      },
    );
  }, 'load');

  private fail(caught: unknown): void {
    this.loadedFor = undefined;
    this.scope.loading = false;
    this.scope.error =
      caught instanceof ApiError && caught.status === 404
        ? t('customers.detail.notFound')
        : t('customers.detail.loadFailed', { reason: caught instanceof Error ? caught.message : '' }).trim();
  }

  private showHeader(row: CustomerRow | undefined): void {
    const s = this.scope;
    const fields = row ? customerRowFields(row) : undefined;
    s.name = fields?.name ?? '';
    s.cpfLabel = fields?.cpfLabel ?? '';
    s.phoneLabel = fields?.phoneLabel ?? '';
    s.email = fields?.email ?? '';
    s.unitName = fields?.unitName ?? '';
    s.sinceLabel = fields?.sinceLabel ?? '';
    s.situation = fields?.situation;
    s.situationLabel = fields?.situationLabel ?? '';
    s.balance = fields?.balance ?? 0;
    s.balanceLabel = fields && fields.balance !== 0 ? fields.balanceLabel : '';
    s.petCount = fields?.petCount ?? 0;
    s.marketing = row?.marketing ?? false;
    s.avatarUrl = row ? new CustomerImageGet({ id: row.id }).url(apiSession()) : '';
  }
}
