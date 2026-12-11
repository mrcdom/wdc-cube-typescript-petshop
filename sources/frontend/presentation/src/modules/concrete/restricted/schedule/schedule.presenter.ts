/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Presenter of `/store/schedule` (Schedule): day or week, filters in the address, draggable cards with
 * optimistic rescheduling (reverts if the server refuses), statuses menu and reminders. The child
 * dialogs (new booking, visit) call `refresh()` after changing the data.
 */
import { t } from '../../../../i18n/i18n';
import { CubePresenter, untracked, type FlipIntent } from 'wdc-cube';
import { ApiError, type VisitStatus } from '../../../../domain/index';
import { Clock } from '../../../../infra/index';
import type { RootPresenter } from '../../../root.presenter';
import type { RestrictedPresenter } from '../restricted.presenter';
import type { ScheduleQuery, VisitRow } from './schedule-query';
import { ScheduleKeys, type ScheduleViewMode } from './schedule.key';
import { ScheduleColumnScope, ScheduleScope, VisitCardScope } from './schedule.scope';
import { addDays, isMovable } from './schedule-time';
import { boardOf } from './schedule-layout';
import { BOOKERS, loadSignatureOf, movedVisitOf, scheduleQueryOf, withVisit } from './schedule-board';
import { markPending, writeBoard } from './schedule-board-writer';
import { ScheduleData, type ScheduleLoaded } from './schedule-data';
import { ScheduleNewKeys } from './new/schedule-new.key';
import { ScheduleVisitKeys } from './visit/schedule-visit.key';

/** Schedule screen. */
export class SchedulePresenter extends CubePresenter<RootPresenter, ScheduleScope> {
  private shell: RestrictedPresenter | undefined;
  /** Request ticket: only counts up and never comes back (rule 18). */
  private pending = 0;
  /** Signature of the last requested load and of the one at hand (rule 17: passing through is not reloading). */
  private requested = '';
  private loadedFor = '';
  /**
   * Access to the API (references cache). Whoever changes the scope is this presenter: the collaborators return
   * values (`ScheduleData`, `schedule-board`, `schedule-layout`) or receive it from it, explicitly and on its turn
   * dele, o objeto a escrever (`schedule-board-writer`, `schedule-card`).
   */
  private readonly api = new ScheduleData();
  /** Data at hand, changed only by deliveries and actions. */
  private data: ScheduleLoaded | undefined;
  /** Cancels the subscription to the day turnover. */
  private stopWatchingDay = () => {};

  constructor(app: RootPresenter) {
    // outside the journal: see NEW_SCOPE_NOTE in modules/links.ts
    super(
      app,
      untracked(() => new ScheduleScope()),
    );
  }

  override async applyParameters(intent: FlipIntent, initialization: boolean, _last: boolean): Promise<boolean> {
    const keys = new ScheduleKeys(this.app, intent);
    // on every call: the level above decides the shell (and the slot, used straight from the keys) (rule 1)
    this.shell = keys.owner;
    if (!(await this.shell?.allowEntry('schedule', intent))) return false;
    keys.screen = this;
    if (initialization) {
      this.scope.onPickDate = this.action(this.onPickDate);
      this.scope.onShift = this.action(this.onShift);
      this.scope.onToday = this.action(this.onToday);
      this.scope.onPickView = this.action(this.onPickView);
      this.scope.onPickProfessional = this.action(this.onPickProfessional);
      this.scope.onPickKind = this.action(this.onPickKind);
      this.scope.onNew = this.action(this.onNew);
      this.scope.onRefresh = this.action(this.onRefresh);
      this.scope.onToggleReminders = this.action(this.onToggleReminders);
      const profile = this.app.session?.user.profile;
      // the signature does not come back on a failed flip: it waits for the commit (rule 18)
      this.afterCommit(() => (this.stopWatchingDay = this.app.watchDay(this.action(this.onNewDay))));
      this.scope.canCreate = !!profile && BOOKERS.includes(profile);
      this.scope.canFilterProfessional = profile !== 'groomer';
    }
    // "today" is reread on every pass: after midnight, the screen follows the new day on the next trip
    this.scope.today = Clock.INSTANCE.today();
    this.scope.date = keys.date;
    this.scope.view = keys.view;
    this.scope.professional = keys.professional;
    this.scope.kind = keys.kind;
    keys.parentSlot(this.scope);
    // the load waits for the commit and runs in parallel; coming back from a dialog does not reload (rule 17), but the
    // unit switched by the shell (a trip to its own address) changes the signature and reloads
    this.afterCommit(() => this.ensureLoaded());
    return true;
  }

  override publishParameters(intent: FlipIntent): void {
    const keys = new ScheduleKeys(this.app, intent);
    keys.date = this.scope.date;
    keys.view = this.scope.view;
    keys.professional = this.scope.professional;
    keys.kind = this.scope.kind;
  }

  override release(): void {
    this.stopWatchingDay();
    super.release();
  }

  /** A child dialog changed the data: reloads what is on screen (without waiting). */
  refresh(): void {
    this.startLoad(this.queryOf());
  }

  // :: Actions

  protected async onPickDate(iso: string): Promise<void> {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return;
    this.scope.date = iso === this.scope.today ? undefined : iso;
    this.followState();
  }

  protected async onShift(direction: number): Promise<void> {
    const step = this.scope.view === 'week' ? 7 : 1;
    const next = addDays(this.scope.shownDate, Math.sign(direction) * step);
    this.scope.date = next === this.scope.today ? undefined : next;
    this.followState();
  }

  protected async onToday(): Promise<void> {
    this.scope.date = undefined;
    this.followState();
  }

  protected async onPickView(view: ScheduleViewMode): Promise<void> {
    if (view === this.scope.view) return;
    this.scope.view = view;
    this.followState();
  }

  protected async onPickProfessional(index: number): Promise<void> {
    this.scope.professional = this.scope.professionals[index]?.value;
    this.followState();
  }

  protected async onPickKind(index: number): Promise<void> {
    this.scope.kind = this.scope.kinds[index]?.value;
    this.followState();
  }

  protected async onNew(): Promise<void> {
    await new ScheduleNewKeys(this.app).flip();
  }

  protected async onRefresh(): Promise<void> {
    this.refresh();
  }

  protected async onToggleReminders(): Promise<void> {
    this.scope.remindersOpen = !this.scope.remindersOpen;
  }

  /**
   * The day turned over with the schedule open: "today" becomes the new day (the screen with no date in the address follows it,
   * and so do the reminders). With a dialog on top, nothing changes now: coming back to this screen rereads the clock.
   */
  protected async onNewDay(today: string): Promise<void> {
    if (this.app.lastPlace !== ScheduleKeys.place || today === this.scope.today) return;
    this.scope.today = today;
    if (this.scope.date === today) {
      // the chosen date became today: leaves the address, as when choosing today
      this.scope.date = undefined;
      this.updateHistory();
    }
    this.ensureLoaded();
  }

  /** Same place: state + address, no flip (rule 7); the load comes in parallel. */
  private followState(): void {
    this.updateHistory();
    this.ensureLoaded();
  }

  // :: Loading

  private queryOf(): ScheduleQuery {
    const s = this.scope;
    return scheduleQueryOf(s.shownDate, s.view, this.shell?.unitId ?? 0, s.canFilterProfessional ? s.professional : undefined, s.kind);
  }

  private ensureLoaded(): void {
    const query = this.queryOf();
    if (this.signatureOf(query) === this.requested) return;
    this.startLoad(query);
  }

  /** Starts a load; the response takes its turn through `deliver` (rule 19). Never awaited. */
  private startLoad(query: ScheduleQuery): void {
    if (!query.unitId) return;
    const token = ++this.pending;
    this.requested = this.signatureOf(query);
    this.scope.loading = true;
    void this.deliver(
      this.api.load(query, this.scope.today),
      (loaded) => {
        if (token !== this.pending) return; // lost the race: stays quiet (rule 6)
        this.data = loaded;
        this.loadedFor = this.signatureOf(query);
        this.scope.loading = false;
        this.scope.failure = '';
        this.show();
      },
      (caught) => {
        if (token !== this.pending) return;
        this.requested = this.loadedFor;
        this.scope.loading = false;
        this.scope.failure = caught instanceof ApiError ? caught.message : t('schedule.loadFailed');
      },
    );
  }

  private signatureOf(query: ScheduleQuery): string {
    return loadSignatureOf(query, this.scope.today);
  }

  // :: What the screen shows

  /** Builds the screen with the data at hand (after a load, a rescheduling or a change). */
  private show(): void {
    const loaded = this.data;
    if (!loaded) return;
    const profile = this.app.session?.user.profile;
    writeBoard(this.scope, boardOf(loaded, this.scope.view, this.scope.today, this.app.session?.user), loaded.refs, loaded.query.unitId, {
      newColumn: (identity) => this.newColumn(identity),
      newCard: (id) => this.newCard(id),
      photoUrl: (petId) => this.api.photoUrl(petId),
      canMove: !!profile && BOOKERS.includes(profile),
    });
  }

  private newColumn(identity: string): ScheduleColumnScope {
    // new object: outside the journal (NEW_SCOPE_NOTE in modules/links.ts)
    const column = untracked(() => new ScheduleColumnScope());
    column.identity = identity;
    column.onDropVisit = this.action(async (id: number, minute: number) => this.move(id, column.day, minute, column.professionalId));
    column.update = this.update;
    return column;
  }

  private newCard(id: number): VisitCardScope {
    const card = untracked(() => new VisitCardScope());
    card.onOpen = this.action(async () => this.open(id));
    card.onAdvance = this.action(async (status: VisitStatus) => this.advance(id, status));
    card.update = this.update;
    return card;
  }

  // :: Changes

  /**
   * Reschedules: the card goes right away to the new spot (optimistic) and goes back if the server refuses
   * (409, time taken; 422, outside the unit's hours).
   */
  private async move(id: number, day: string, minute: number, professionalId: number | undefined): Promise<void> {
    const loaded = this.data;
    const visit = loaded?.visits.find((v) => v.id === id);
    if (!loaded || !visit || !isMovable(visit.status)) return;
    const moved = movedVisitOf(visit, day, minute, professionalId, loaded.refs.users);
    if (!moved) return;
    this.replace(moved);
    markPending(this.scope, id, true);
    try {
      this.replace(await this.api.move(id, moved.start, moved.professionalId));
    } catch (caught) {
      this.replace(visit);
      if (caught instanceof ApiError && caught.status >= 400 && caught.status < 500) {
        this.app.alert('warning', t('schedule.moveFailed'), caught.message);
      } else {
        throw caught;
      }
    } finally {
      markPending(this.scope, id, false);
    }
  }

  private async advance(id: number, status: VisitStatus): Promise<void> {
    try {
      this.replace(await this.api.advance(id, status));
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 409) {
        this.app.alert('warning', t('schedule.statusFailed'), caught.message);
        this.refresh();
        return;
      }
      throw caught;
    }
  }

  private async open(id: number): Promise<void> {
    const keys = new ScheduleVisitKeys(this.app);
    keys.visit = id;
    // the row at hand travels as an attribute (it does not go to the address); the dialog shows it without waiting
    keys.row = this.data?.visits.find((v) => v.id === id) ?? this.data?.reminders.find((v) => v.id === id);
    await keys.flip();
  }

  /** Replaces a visit in the data at hand and redraws. */
  private replace(visit: VisitRow): void {
    const loaded = this.data;
    if (!loaded) return;
    this.data = withVisit(loaded, visit);
    this.show();
  }

  /** The visit at hand, if it is on screen (the dialog uses it without going to the server). */
  visitInHand(id: number): VisitRow | undefined {
    return this.data?.visits.find((v) => v.id === id);
  }

  /** The unit being worked in (the shell's). */
  get unit(): number | undefined {
    return this.shell?.unitId;
  }

  /** Date and professional suggested for a new booking (what the screen shows). */
  get suggestion(): { date: string; professionalId: number | undefined } {
    return { date: this.scope.shownDate, professionalId: this.scope.professional };
  }
}
