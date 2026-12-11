/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Presenter of `/store/schedule/new` (New booking): wizard customer → pet → services → free
 * time → confirmation. The chosen ids and the step go to the address (the draft survives F5; the
 * notes text does not). Saving notifies the schedule (`refresh`) and goes back to it on the booked day; a
 * time taken in the meantime (409) goes back to the times step, reloaded.
 */
import { t } from '../../../../../i18n/i18n';
import { CubePresenter, NOOP_VOID, untracked, type FlipIntent, type ScopeSlot } from 'wdc-cube';
import { ApiError } from '../../../../../domain/index';
import { Clock } from '../../../../../infra/index';
import type { RootPresenter } from '../../../../root.presenter';
import { ScheduleKeys } from '../schedule.key';
import type { SchedulePresenter } from '../schedule.presenter';
import { BOOKERS } from '../schedule-board';
import { ScheduleNewKeys } from './schedule-new.key';
import { ScheduleNewScope } from './schedule-new.scope';
import { customerOptionOf, reachOf } from './schedule-new-choices';
import { writeCustomer, writeProfessionals, writeServices, writeSlots } from './schedule-new-writer';
import { ScheduleNewData, type NewVisitFetched } from './schedule-new-data';
import { NewVisitCache } from './schedule-new-cache';

/** New booking dialog. */
export class ScheduleNewPresenter extends CubePresenter<RootPresenter, ScheduleNewScope> {
  /** A field, not only in the keys: read from the keys in applyParameters, but release() needs it to remove the dialog. */
  private dialogSlot: ScopeSlot = NOOP_VOID;
  private screen: SchedulePresenter | undefined;
  private pending = 0;
  private searches = 0;
  /**
   * Access to the API. Whoever changes the scope is this presenter: `ScheduleNewData`, `NewVisitCache` and `schedule-new-choices`
   * return values; `schedule-new-writer` receives the scope from it, explicitly and on its turn.
   */
  private readonly api = new ScheduleNewData();
  /** What is already at hand (marked only on delivery). */
  private readonly cache = new NewVisitCache();
  /** Cancels the subscription to the day turnover. */
  private stopWatchingDay = () => {};

  constructor(app: RootPresenter) {
    // outside the journal: see NEW_SCOPE_NOTE in modules/links.ts
    super(
      app,
      untracked(() => new ScheduleNewScope()),
    );
  }

  override release(): void {
    // without this, the dialog stays drawn after leaving the path (rule 12); but only if the slot
    // is still its own: from one dialog to another, the new one already holds it when this one leaves (see modules/links.ts)
    if (this.app.scope.dialog === this.scope) this.dialogSlot(undefined);
    this.stopWatchingDay();
    super.release();
  }

  override async applyParameters(intent: FlipIntent, initialization: boolean, _last: boolean): Promise<boolean> {
    const keys = new ScheduleNewKeys(this.app, intent);
    // on every call: the level above decides the slot (rule 1)
    this.dialogSlot = keys.dialogSlot;
    this.screen = keys.screen;
    const profile = this.app.session?.user.profile;
    if (!profile || !BOOKERS.includes(profile)) {
      // a profile that does not book: the schedule stays, with what the address brought of it
      await this.app.flipToIntent(intent.redirect(ScheduleKeys.place));
      return false;
    }
    if (initialization) {
      this.scope.onClose = this.action(this.onClose);
      this.scope.onStep = this.action(this.onStep);
      this.scope.onPickCustomer = this.action(this.onPickCustomer);
      this.scope.onPickPet = this.action(this.onPickPet);
      this.scope.onPickServices = this.action(this.onPickServices);
      this.scope.onPickDate = this.action(this.onPickDate);
      this.scope.onPickProfessional = this.action(this.onPickProfessional);
      this.scope.onPickSlot = this.action(this.onPickSlot);
      this.scope.onConfirm = this.action(this.onConfirm);
      this.scope.onSyncFromTime = (text) =>
        untracked(() => {
          this.scope.fromTime = text;
          writeSlots(this.scope, this.cache.slots);
        });
      this.scope.onSyncNotes = (text) => untracked(() => (this.scope.notes = text));
      this.scope.findCustomers = (text) => this.findCustomers(text);
      // the signature does not come back on a failed flip: it waits for the commit (rule 18)
      this.afterCommit(() => (this.stopWatchingDay = this.app.watchDay(this.action(this.onNewDay))));
    }
    // "today" (the date limit) is reread on every pass
    this.scope.today = Clock.INSTANCE.today();
    const today = this.scope.today;
    this.scope.customer = keys.customer;
    this.scope.pet = keys.customer ? keys.pet : undefined;
    this.scope.services = keys.services;
    this.scope.start = keys.start && keys.start.slice(0, 10) >= today ? keys.start : undefined;
    this.scope.professional = this.scope.start ? keys.slotProfessional : undefined;
    // the name follows the address's time (browser Back goes back to another time already chosen)
    this.scope.professionalName = this.cache.slotOf(this.scope.start, this.scope.professional)?.professionalName ?? '';
    const date = this.scope.start?.slice(0, 10) ?? keys.slotDate ?? this.defaultDate();
    this.scope.date = date < today ? today : date;
    // the address's services (and pet) may have changed: prices and teams again, before the step
    writeServices(this.scope, this.cache.catalog);
    this.reach(keys.step);
    this.dialogSlot(this.scope);
    this.afterCommit(() => this.ensureLoaded());
    return true;
  }

  override publishParameters(intent: FlipIntent): void {
    const keys = new ScheduleNewKeys(this.app, intent);
    keys.step = this.scope.step;
    keys.customer = this.scope.customer;
    keys.pet = this.scope.pet;
    keys.services = this.scope.services;
    keys.start = this.scope.start;
    keys.slotProfessional = this.scope.professional;
    // the date of the times goes to the address only when it is neither the chosen time's nor the schedule's
    keys.slotDate = !this.scope.start && this.scope.date !== this.defaultDate() ? this.scope.date : undefined;
  }

  /**
   * The day turned over with the dialog open: it is an edit, so nothing reloads on its own; only the date limit
   * moves to the new day (the date choice and the confirmation check it, and the API refuses a time in the past).
   */
  protected async onNewDay(today: string): Promise<void> {
    this.scope.today = today;
  }

  /** The date the schedule shows (or today). */
  private defaultDate(): string {
    const date = this.screen?.suggestion.date ?? this.scope.today;
    return date < this.scope.today ? this.scope.today : date;
  }

  // :: Actions

  /** Back to the schedule as it is; cancelling does not change data, so it notifies nobody. */
  protected async onClose(): Promise<void> {
    await new ScheduleKeys(this.app).flip();
  }

  protected async onStep(step: number): Promise<void> {
    if (step < 1 || step > this.scope.reachable || step === this.scope.step) return;
    this.scope.step = step;
    this.follow();
  }

  protected async onPickCustomer(id: number): Promise<void> {
    if (id <= 0) return;
    if (id !== this.scope.customer) {
      this.scope.customer = id;
      this.scope.customerInfo = undefined;
      this.scope.pets = [];
      this.scope.pet = undefined;
      this.clearSlot();
    }
    this.reach(2);
    this.follow();
  }

  protected async onPickPet(id: number): Promise<void> {
    if (!this.scope.pets.some((pet) => pet.id === id)) return;
    this.scope.pet = id;
    writeServices(this.scope, this.cache.catalog);
    this.reach(3);
    this.follow();
  }

  protected async onPickServices(ids: number[]): Promise<void> {
    const known = new Set(this.scope.serviceChoices.map((s) => s.id));
    const services = ids.filter((id) => known.has(id));
    if (services.join() === this.scope.services.join()) return;
    this.scope.services = services;
    this.clearSlot();
    // the "a single team" rule applies right away: without this, the previous notice locks (or unlocks) the next step
    writeServices(this.scope, this.cache.catalog);
    this.reach(this.scope.step);
    this.follow();
  }

  protected async onPickDate(iso: string): Promise<void> {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(iso) || iso === this.scope.date) return;
    if (iso < this.scope.today) {
      this.scope.slotsNote = t('schedule.new.pickFuture');
      return;
    }
    this.scope.date = iso;
    this.clearSlot();
    this.reach(this.scope.step);
    this.follow();
  }

  protected async onPickProfessional(index: number): Promise<void> {
    this.scope.professionalFilter = index >= 0 && index < this.scope.professionalChoices.length ? index : 0;
    writeSlots(this.scope, this.cache.slots);
  }

  protected async onPickSlot(professionalId: number, start: string): Promise<void> {
    const slot = this.cache.slotOf(start, professionalId);
    if (!slot) return;
    this.scope.start = slot.start;
    this.scope.professional = slot.professionalId;
    this.scope.professionalName = slot.professionalName;
    this.scope.error = '';
    this.reach(5);
    this.follow();
  }

  protected async onConfirm(): Promise<void> {
    const { customer, pet, services, start, professional } = this.scope;
    const unitId = this.screen ? this.unitId() : undefined;
    if (!this.scope.canConfirm || !customer || !pet || !start || !professional || !unitId) return;
    this.scope.saving = true;
    this.scope.error = '';
    try {
      await this.api.create({ unitId, petId: pet, serviceIds: services, professionalId: professional, start, notes: this.scope.notes.trim() });
    } catch (caught) {
      if (!(caught instanceof ApiError) || caught.status < 400 || caught.status >= 500) throw caught;
      this.scope.error = caught.message;
      if (caught.status === 409) {
        // the time was taken in the meantime: back to the times, reloaded
        this.clearSlot();
        this.cache.forgetSlots();
        this.reach(4);
        this.follow();
      }
      return;
    } finally {
      this.scope.saving = false;
    }
    // whoever changed the data notifies the list's owner (rule 17); and goes back to the schedule on the booked day
    this.screen?.refresh();
    const keys = new ScheduleKeys(this.app);
    keys.date = start.slice(0, 10) === this.scope.today ? undefined : start.slice(0, 10);
    await keys.flip();
  }

  /** Same place: state + address, no flip (rule 7); what is missing comes in parallel. */
  private follow(): void {
    this.updateHistory();
    this.ensureLoaded();
  }

  private clearSlot(): void {
    this.scope.start = undefined;
    this.scope.professional = undefined;
    this.scope.professionalName = '';
  }

  /** Recalculates how far one can go and puts the step at the requested one, without going past it. */
  private reach(step: number): void {
    const { reachable, step: reached } = reachOf(this.scope, step);
    this.scope.reachable = reachable;
    this.scope.step = reached;
  }

  private unitId(): number | undefined {
    return this.screen?.unit;
  }

  // :: Consultas

  private async findCustomers(text: string): Promise<{ id: number; label: string }[]> {
    const search = text.trim();
    const token = ++this.searches;
    let items;
    try {
      items = await this.api.searchCustomers(search);
    } catch (caught) {
      // the search is only a query of the combo: if it failed, the list stays empty and the reason goes to the notice
      if (token === this.searches) this.app.unexpected(t('schedule.new.searchFailed'), caught);
      return [];
    }
    if (token !== this.searches) return [];
    return items.map(customerOptionOf);
  }

  // :: Loading

  /** Fetches what is missing for what is chosen; the response takes its turn (rule 19). */
  private ensureLoaded(): void {
    const s = this.scope;
    const needs = this.cache.needs({ customer: s.customer, reachable: s.reachable, date: s.date, services: s.services, unitId: this.unitId() });
    if (!needs) return;

    const token = ++this.pending;
    s.loading = needs.catalog || needs.customer !== undefined;
    if (needs.slots) {
      s.slotsLoading = true;
      s.slotsNote = '';
    }
    void this.deliver(
      this.api.fetch(needs),
      (data) => {
        if (token !== this.pending) return;
        s.loading = false;
        s.slotsLoading = false;
        this.receive(data);
      },
      (caught) => {
        if (token !== this.pending) return;
        s.loading = false;
        s.slotsLoading = false;
        s.slotsNote = caught instanceof ApiError ? caught.message : t('schedule.new.slotsFailed');
      },
    );
  }

  private receive(data: NewVisitFetched): void {
    const s = this.scope;
    const before = [s.step, s.customer, s.pet, s.services.join(), s.start].join('|');
    this.cache.accept(data);
    if (data.customer) {
      writeCustomer(s, data.customer);
    }
    writeServices(this.scope, this.cache.catalog);
    if (data.slots) {
      writeProfessionals(this.scope, this.cache.slots);
      writeSlots(this.scope, this.cache.slots);
      const chosen = this.cache.slotOf(s.start, s.professional);
      if (s.start && !chosen) this.clearSlot();
      s.professionalName = chosen?.professionalName ?? '';
    }
    this.reach(s.step);
    // what the address brought and is no longer valid leaves it
    if ([s.step, s.customer, s.pet, s.services.join(), s.start].join('|') !== before) this.updateHistory();
    // the just-validated choice may ask for the times
    this.ensureLoaded();
  }
}
