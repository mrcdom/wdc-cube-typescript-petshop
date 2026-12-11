/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Presenter of `/store/services`: the price table per size (and the duration), edited cell by cell.
 * The changes stay pending (highlighted) until "Save", which sends the price table in a single batch.
 * The category on show is an address parameter; switching tabs does not lose the pending changes.
 */
import { I18n, t } from '../../../../i18n/i18n';
import { CubePresenter, untracked, type FlipIntent } from 'wdc-cube';
import { ApiError, SIZES, type AnimalSize, type Service } from '../../../../domain/index';
import { apiSession } from '../../../../infra/index';
import type { RootPresenter } from '../../../root.presenter';
import { ServiceNewKeys } from './new/service-new.key';
import { ServiceCategoryQuery, ServicePriceUpdate, ServiceQuery, ServiceUpdate, type ServiceCategory } from 'petshop-shared-api';
import { ServicesKeys } from './services.key';
import { ServicesScope } from './services.scope';
import { serviceGridRow, type ServiceCategoryId, type ServiceEdit, type ServiceField } from './services-table';

/** Services screen. */
export class ServicesPresenter extends CubePresenter<RootPresenter, ServicesScope> {
  private pending = 0;
  private services: Service[] = [];
  private categories: ServiceCategory[] = [];
  private loaded = false;
  // unsaved changes, per service (they survive the tab switch)
  private edits = new Map<number, ServiceEdit>();

  constructor(app: RootPresenter) {
    // outside the journal: see NEW_SCOPE_NOTE in modules/links.ts
    super(
      app,
      untracked(() => new ServicesScope()),
    );
  }

  override async applyParameters(intent: FlipIntent, initialization: boolean, _last: boolean): Promise<boolean> {
    const keys = new ServicesKeys(this.app, intent);
    if (!(await keys.owner?.allowEntry('services', intent))) return false;
    keys.screen = this;
    if (initialization) {
      const scope = this.scope;
      scope.onSelectCategory = this.action(this.onSelectCategory);
      scope.onEditCell = this.action(this.onEditCell);
      scope.onSyncAdjust = (text) => untracked(() => (scope.adjustText = text));
      scope.onAdjust = this.action(this.onAdjust);
      scope.onSave = this.action(this.onSave);
      scope.onDiscard = this.action(this.onDiscard);
      scope.onNew = this.action(this.onNew);
    }
    this.scope.category = keys.category;
    if (this.loaded) this.showRows();
    else this.scope.loading = true;
    keys.parentSlot(this.scope);
    // opening and closing the new service dialog passes through here: the table at hand is valid (rule 17)
    if (!this.loaded) this.afterCommit(() => this.load());
    return true;
  }

  override publishParameters(intent: FlipIntent): void {
    const keys = new ServicesKeys(this.app, intent);
    keys.category = this.scope.category;
  }

  /** Whoever created a service notifies: reloads (the pending changes remain). */
  refresh(): void {
    this.load();
  }

  protected async onSelectCategory(category: ServiceCategoryId | undefined): Promise<void> {
    if (category === this.scope.category) return;
    this.scope.category = category;
    this.showRows();
    this.updateHistory(); // same place: the category is a parameter
  }

  protected async onEditCell(id: number, field: ServiceField, value: number): Promise<void> {
    const service = this.services.find((s) => s.id === id);
    if (!service || !Number.isFinite(value)) return;
    const edit: ServiceEdit = { ...this.edits.get(id) };
    if (field === 'minutes') {
      const minutes = Math.round(value);
      if (minutes < 5 || minutes > 720) {
        this.scope.notice = t('services.minutesRange');
        return;
      }
      if (minutes === service.minutes) delete edit.minutes;
      else edit.minutes = minutes;
    } else {
      const cents = Math.round(value * 100);
      if (cents < 0) return;
      const prices = { ...edit.prices };
      if (cents === service.prices[field]) delete prices[field];
      else prices[field] = cents;
      if (Object.keys(prices).length) edit.prices = prices;
      else delete edit.prices;
    }
    this.setEdit(id, edit);
    this.scope.notice = undefined;
    this.showRows();
  }

  protected async onAdjust(): Promise<void> {
    const percent = this.scope.adjustPercent;
    if (percent === undefined) {
      this.scope.notice = t('services.adjustInvalid');
      return;
    }
    for (const service of this.visible()) {
      const edit: ServiceEdit = { ...this.edits.get(service.id) };
      const prices = { ...edit.prices };
      for (const size of SIZES) {
        const base = prices[size] ?? service.prices[size];
        // rounds to R$ 0.10, like a counter price table
        prices[size] = Math.round((base * (1 + percent / 100)) / 10) * 10;
      }
      edit.prices = prices;
      this.setEdit(service.id, edit);
    }
    this.scope.notice = t('services.adjusted', { percent: I18n.INSTANCE.number(percent), count: this.visible().length });
    this.showRows();
  }

  protected async onSave(): Promise<void> {
    if (!this.edits.size) return;
    this.scope.saving = true;
    try {
      const prices: { id: number; prices: Record<AnimalSize, number> }[] = [];
      for (const [id, edit] of this.edits) {
        const service = this.services.find((s) => s.id === id)!;
        if (edit.minutes !== undefined) await new ServiceUpdate({ id, fields: { minutes: edit.minutes } }).run(apiSession());
        if (edit.prices) prices.push({ id, prices: { ...service.prices, ...edit.prices } });
      }
      if (prices.length) await new ServicePriceUpdate({ prices }).run(apiSession());
      const count = this.edits.size;
      this.edits = new Map();
      this.services = (await new ServiceQuery().run(apiSession())).services;
      this.showRows();
      this.scope.notice = t('services.saved', { count });
    } catch (caught) {
      if (caught instanceof ApiError && (caught.status === 400 || caught.status === 422)) this.scope.notice = caught.message;
      else throw caught;
    } finally {
      this.scope.saving = false;
    }
  }

  protected async onDiscard(): Promise<void> {
    this.edits = new Map();
    this.scope.notice = undefined;
    this.showRows();
  }

  protected async onNew(): Promise<void> {
    await new ServiceNewKeys(this.app).flip();
  }

  private load(): void {
    const token = ++this.pending;
    this.scope.loading = true;
    void this.deliver(
      Promise.all([new ServiceQuery().run(apiSession()).then((o) => o.services), new ServiceCategoryQuery().run(apiSession()).then((o) => o.categories)]),
      ([services, categories]) => {
        if (token !== this.pending) return;
        this.services = services;
        this.categories = categories;
        this.loaded = true;
        this.scope.tabs = [
          { id: undefined, label: t('services.tab', { name: t('services.all'), count: services.length }), color: '#0f766e' },
          ...categories.map((c) => ({
            id: c.id as ServiceCategoryId,
            label: t('services.tab', { name: c.name, count: services.filter((s) => s.category === c.id).length }),
            color: c.color,
          })),
        ];
        this.showRows();
        this.scope.loading = false;
        this.scope.error = undefined;
      },
      (caught) => {
        if (token !== this.pending) return;
        this.scope.loading = false;
        this.scope.error = t('services.loadFailed');
        this.app.unexpected(t('services.loadFailed'), caught);
      },
    );
  }

  /** The known categories (for the new service dialog). */
  get serviceCategories(): readonly ServiceCategory[] {
    return this.categories;
  }

  private visible(): Service[] {
    const category = this.scope.category;
    return this.services.filter((s) => !category || s.category === category);
  }

  private showRows(): void {
    const names = new Map(this.categories.map((c) => [c.id, c.name]));
    this.scope.rows = this.visible().map((s) => serviceGridRow(s, names.get(s.category) ?? s.category, this.edits.get(s.id)));
    let cells = 0;
    for (const edit of this.edits.values()) cells += (edit.minutes !== undefined ? 1 : 0) + Object.keys(edit.prices ?? {}).length;
    this.scope.pendingCount = cells;
    this.scope.pendingServices = this.edits.size;
  }

  private setEdit(id: number, edit: ServiceEdit): void {
    const edits = new Map(this.edits);
    if (edit.minutes === undefined && !edit.prices) edits.delete(id);
    else edits.set(id, edit);
    this.edits = edits;
  }
}
