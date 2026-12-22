/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Presenter of `/store/suppliers/detail`: the supplier registration (creation, update, deletion) and
 * the purchase orders. The order dialog notifies the record (`refreshOrders`) after saving.
 */
import { CubePresenter, untracked, type FlipIntent } from 'wdc-cube';
import { ApiError } from '../../../../../domain/index';
import { t } from '../../../../../i18n/i18n';
import type { RootPresenter } from '../../../../root.presenter';
import { orderGridRow } from '../supplier-format';
import { PurchaseOrderQuery, SupplierCreate, SupplierDelete, SupplierGet, SupplierUpdate } from 'petshop-shared-api';
import { apiSession } from '../../../../../infra/index';
import type { SupplierDraft, SupplierRow } from '../suppliers.types';
import { SupplierListKeys } from '../list/supplier-list.key';
import { SupplierOrderKeys } from './order/supplier-order.key';
import { SupplierDetailKeys } from './supplier-detail.key';
import { SupplierDetailScope, type ContactField, type ContactRow } from './supplier-detail.scope';

/** The form values, to know whether they changed. */
type FormValues = Pick<SupplierDetailScope, 'name' | 'cnpj' | 'leadDaysText' | 'contacts'>;

/** Supplier record. */
export class SupplierDetailPresenter extends CubePresenter<RootPresenter, SupplierDetailScope> {
  private pending = 0;
  private ordersPending = 0;
  private loaded: FormValues | undefined;
  private loadedId: number | 'new' | undefined;
  private nextKey = 1;

  constructor(app: RootPresenter) {
    // outside the journal: see NEW_SCOPE_NOTE in modules/links.ts
    super(
      app,
      untracked(() => new SupplierDetailScope()),
    );
  }

  override async applyParameters(intent: FlipIntent, initialization: boolean, _last: boolean): Promise<boolean> {
    const keys = new SupplierDetailKeys(this.app, intent);
    keys.screen = this;
    if (initialization) this.bindActions();
    this.scope.supplier = keys.supplier;
    const wanted = keys.supplier ?? 'new';
    if (wanted !== this.loadedId) this.scope.loading = true;
    keys.parentSlot(this.scope);
    // opening and closing the order passes through here: the registration at hand is valid (rule 17)
    if (wanted !== this.loadedId) this.afterCommit(() => this.load(keys.supplier));
    return true;
  }

  override publishParameters(intent: FlipIntent): void {
    const keys = new SupplierDetailKeys(this.app, intent);
    keys.supplier = this.scope.supplier;
  }

  /** Whoever saved an order notifies: reloads the orders. */
  refreshOrders(): void {
    if (this.scope.supplier !== undefined) this.loadOrders(this.scope.supplier);
  }

  private bindActions(): void {
    const scope = this.scope;
    const sync = (field: 'name' | 'cnpj' | 'leadDaysText') => (value: string) =>
      untracked(() => {
        scope[field] = field === 'cnpj' ? value.replace(/\D/g, '') : value;
        scope.dirty = this.changed();
      });
    scope.onSyncName = sync('name');
    scope.onSyncCnpj = sync('cnpj');
    scope.onSyncLead = sync('leadDaysText');
    scope.onEditContact = this.action(this.onEditContact);
    scope.onAddContact = this.action(this.onAddContact);
    scope.onRemoveContact = this.action(this.onRemoveContact);
    scope.onSave = this.action(this.onSave);
    scope.onDiscard = this.action(this.onDiscard);
    scope.onDelete = this.action(this.onDelete);
    scope.onBack = this.action(this.onBack);
    scope.onOpenOrder = this.action(this.onOpenOrder);
    scope.onNewOrder = this.action(this.onNewOrder);
  }

  protected async onEditContact(key: string, field: ContactField, value: string): Promise<void> {
    const clean = field === 'phone' ? value.replace(/\D/g, '').slice(0, 11) : value.trim().slice(0, field === 'email' ? 120 : 60);
    this.scope.contacts = this.scope.contacts.map((c) => (c.key === key ? { ...c, [field]: clean } : c));
    this.scope.dirty = this.changed();
  }

  protected async onAddContact(): Promise<void> {
    this.scope.contacts = [...this.scope.contacts, { key: `n${this.nextKey++}`, name: '', phone: '', email: '' }];
    this.scope.dirty = this.changed();
  }

  protected async onRemoveContact(key: string): Promise<void> {
    this.scope.contacts = this.scope.contacts.filter((c) => c.key !== key);
    this.scope.dirty = this.changed();
  }

  protected async onSave(): Promise<void> {
    const scope = this.scope;
    scope.submitted = true;
    if (!scope.name.trim() || scope.cnpjError || scope.leadError || scope.contactsError) {
      scope.notice = t('suppliers.detail.checkFields');
      return;
    }
    const draft: SupplierDraft = {
      name: scope.name.trim(),
      cnpj: scope.cnpj,
      leadDays: Number(scope.leadDaysText.trim()),
      contacts: scope.contacts.map(({ name, phone, email }) => ({ name: name.trim(), phone, email })),
    };
    scope.saving = true;
    scope.notice = undefined;
    try {
      const wasNew = scope.isNew;
      const { supplier: saved } = wasNew
        ? await new SupplierCreate({ fields: draft }).run(apiSession())
        : await new SupplierUpdate({ id: scope.supplier!, fields: draft }).run(apiSession());
      scope.supplier = saved.id;
      this.loadedId = saved.id;
      this.showSupplier(saved);
      scope.notice = wasNew ? t('suppliers.detail.created') : t('suppliers.detail.saved');
      if (wasNew) {
        this.updateHistory({ replace: true }); // the record now has an id: written over the entry (Back skips the empty form)
        this.loadOrders(saved.id);
      }
    } catch (caught) {
      if (caught instanceof ApiError && caught.status >= 400 && caught.status < 500) scope.notice = caught.message;
      else throw caught;
    } finally {
      scope.saving = false;
    }
  }

  protected async onDiscard(): Promise<void> {
    if (this.loaded) this.showForm(this.loaded);
    this.scope.submitted = false;
    this.scope.notice = undefined;
  }

  protected async onDelete(): Promise<void> {
    const id = this.scope.supplier;
    if (id === undefined) return;
    try {
      await new SupplierDelete({ id }).run(apiSession());
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 409) {
        this.scope.notice = caught.message;
        return;
      }
      throw caught;
    }
    await new SupplierListKeys(this.app).flip({ replace: true }); // in place of the record that is gone
  }

  protected async onBack(): Promise<void> {
    await new SupplierListKeys(this.app).flip({ replace: true }); // in place of the record, as Back would
  }

  protected async onOpenOrder(orderId: number): Promise<void> {
    const keys = new SupplierOrderKeys(this.app);
    keys.order = orderId;
    await keys.flip();
  }

  protected async onNewOrder(): Promise<void> {
    if (this.scope.isNew) return;
    const keys = new SupplierOrderKeys(this.app);
    keys.order = undefined;
    await keys.flip();
  }

  private load(id: number | undefined): void {
    const token = ++this.pending;
    this.scope.error = undefined;
    this.scope.notice = undefined;
    this.scope.submitted = false;
    if (id === undefined) {
      this.loadedId = 'new';
      this.scope.loading = false;
      this.scope.title = '';
      this.scope.productCount = 0;
      this.scope.orders = [];
      this.loaded = { name: '', cnpj: '', leadDaysText: '7', contacts: [] };
      this.showForm(this.loaded);
      return;
    }
    this.scope.loading = true;
    void this.deliver(
      new SupplierGet({ id }).run(apiSession()).then((o) => o.supplier),
      (supplier) => {
        if (token !== this.pending) return;
        this.loadedId = id;
        this.showSupplier(supplier);
        this.scope.loading = false;
      },
      (caught) => {
        if (token !== this.pending) return;
        this.scope.loading = false;
        this.loadedId = undefined;
        if (caught instanceof ApiError && caught.status === 404) {
          this.scope.error = t('suppliers.detail.notFound', { id });
          return;
        }
        this.scope.error = t('suppliers.detail.openFailed');
        this.app.unexpected(t('suppliers.detail.openFailed'), caught);
      },
    );
    this.loadOrders(id);
  }

  private loadOrders(id: number): void {
    const token = ++this.ordersPending;
    this.scope.ordersLoading = true;
    void this.deliver(
      new PurchaseOrderQuery({ supplier: id }).run(apiSession()).then((o) => o.orders),
      (orders) => {
        if (token !== this.ordersPending) return;
        this.scope.orders = orders.map(orderGridRow);
        this.scope.ordersLoading = false;
      },
      (caught) => {
        if (token !== this.ordersPending) return;
        this.scope.ordersLoading = false;
        this.app.unexpected(t('suppliers.detail.ordersFailed'), caught);
      },
    );
  }

  private showSupplier(supplier: SupplierRow): void {
    this.scope.title = supplier.name;
    this.scope.productCount = supplier.productCount;
    this.loaded = {
      name: supplier.name,
      cnpj: supplier.cnpj,
      leadDaysText: String(supplier.leadDays),
      contacts: supplier.contacts.map((c) => this.contactRow(c)),
    };
    this.showForm(this.loaded);
  }

  private contactRow(contact: { name: string; phone: string; email: string }): ContactRow {
    return { key: `c${this.nextKey++}`, ...contact };
  }

  private showForm(values: FormValues): void {
    Object.assign(this.scope, values);
    this.scope.dirty = false;
  }

  private changed(): boolean {
    const loaded = this.loaded;
    const scope = this.scope;
    if (!loaded) return false;
    const contacts = (list: readonly ContactRow[]) => JSON.stringify(list.map(({ name, phone, email }) => [name, phone, email]));
    return (
      scope.name !== loaded.name ||
      scope.cnpj !== loaded.cnpj ||
      scope.leadDaysText !== loaded.leadDaysText ||
      contacts(scope.contacts) !== contacts(loaded.contacts)
    );
  }
}
