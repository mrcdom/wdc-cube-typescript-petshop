/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Presenter of `/store/schedule/visit` (Visit): shows the visit (the clicked card's right
 * away, or fetched by the id of a pasted link), advances the status through the API's status machine and
 * saves the notes. Whoever changes the data notifies the schedule (`refresh`).
 */
import { t } from '../../../../../i18n/i18n';
import { CubePresenter, NOOP_VOID, untracked, type FlipIntent, type ScopeSlot } from 'wdc-cube';
import { ApiError, formatDateTime, type Profile, type User, type VisitStatus } from '../../../../../domain/index';
import { apiSession } from '../../../../../infra/index';
import { PetImageGet } from 'petshop-shared-api';
import type { RootPresenter } from '../../../../root.presenter';
import { PetDetailKeys } from '../../pets/detail/pet-detail.key';
import type { VisitRow } from '../schedule-query';
import { UserQuery, VisitEventCreate, VisitGet, VisitUpdate } from 'petshop-shared-api';
import { ScheduleKeys } from '../schedule.key';
import type { SchedulePresenter } from '../schedule.presenter';
import { NEXT_STATUS, STATUS_ACTION_LABELS, VISIT_STATUS_LABELS } from '../schedule-time';
import { ScheduleVisitKeys } from './schedule-visit.key';
import { NOTES_MAX, ScheduleVisitScope } from './schedule-visit.scope';

/** Profiles that change the status and the notes. */
const EDITORS: readonly Profile[] = ['manager', 'receptionist', 'veterinarian', 'groomer'];

/** Visit dialog. */
export class ScheduleVisitPresenter extends CubePresenter<RootPresenter, ScheduleVisitScope> {
  /** A field, not only in the keys: read from the keys in applyParameters, but release() needs it to remove the dialog. */
  private dialogSlot: ScopeSlot = NOOP_VOID;
  private screen: SchedulePresenter | undefined;
  private pending = 0;
  /** Id of the visit at hand, requested and received (rule 17). */
  private requested = 0;
  private users: User[] | undefined;

  constructor(app: RootPresenter) {
    // outside the journal: see NEW_SCOPE_NOTE in modules/links.ts
    super(
      app,
      untracked(() => new ScheduleVisitScope()),
    );
  }

  override release(): void {
    // without this, the dialog stays drawn after leaving the path (rule 12); but only if the slot
    // is still its own: from one dialog to another, the new one already holds it when this one leaves (see modules/links.ts)
    if (this.app.scope.dialog === this.scope) this.dialogSlot(undefined);
    super.release();
  }

  override async applyParameters(intent: FlipIntent, initialization: boolean, _last: boolean): Promise<boolean> {
    const keys = new ScheduleVisitKeys(this.app, intent);
    // on every call: the level above decides the slot (rule 1)
    this.dialogSlot = keys.dialogSlot;
    this.screen = keys.screen;
    const id = keys.visit;
    if (id === undefined) {
      // without a visit there is no dialog: back to the schedule with what the address brought
      await this.app.flipToIntent(intent.redirect(ScheduleKeys.place));
      return false;
    }
    if (initialization) {
      this.scope.onClose = this.action(this.onClose);
      this.scope.onAdvance = this.action(this.onAdvance);
      this.scope.onSaveNotes = this.action(this.onSaveNotes);
      this.scope.onSyncNotes = (text) => untracked(() => (this.scope.notesDraft = text));
      this.scope.onOpenPet = this.action(this.onOpenPet);
      this.scope.onRetry = this.action(this.onRetry);
      const profile = this.app.session?.user.profile;
      this.scope.canEdit = !!profile && EDITORS.includes(profile);
    }
    const shown = this.scope.visit;
    this.scope.visit = id;
    this.scope.title = t('schedule.visit.titleId', { id });
    // the row at hand (the clicked card) shows right away; the load brings the updated timeline. Only when
    // the visit changes: passing through the same one again does not replace what already came from the server with the schedule row
    const row = keys.row?.id === id ? keys.row : this.screen?.visitInHand(id);
    // another visit in the same dialog (edited address, Back): the previous one's draft does not pass to it
    if (shown !== undefined && shown !== id) this.scope.notesDraft = this.scope.notes;
    if (row && shown !== id) this.showRow(row);
    this.dialogSlot(this.scope);
    this.afterCommit(() => this.ensureLoaded(id));
    return true;
  }

  override publishParameters(intent: FlipIntent): void {
    const keys = new ScheduleVisitKeys(this.app, intent);
    keys.visit = this.scope.visit;
  }

  // :: Actions

  /** Back to the schedule as it is (from a pasted link, the schedule is the logical parent). */
  protected async onClose(): Promise<void> {
    await new ScheduleKeys(this.app).flip({ replace: true }); // closing: in place of the dialog, as Back would
  }

  protected async onAdvance(status: VisitStatus): Promise<void> {
    const id = this.scope.visit;
    if (!id || !NEXT_STATUS[this.scope.status].includes(status)) return;
    this.scope.saving = true;
    try {
      this.showRow((await new VisitEventCreate({ id, fields: { status, note: '' } }).run(apiSession())).visit);
      this.screen?.refresh();
    } catch (caught) {
      if (!(caught instanceof ApiError) || caught.status !== 409) throw caught;
      this.app.alert('warning', t('schedule.statusFailed'), caught.message);
      this.requested = 0;
      this.ensureLoaded(id);
    } finally {
      this.scope.saving = false;
    }
  }

  protected async onSaveNotes(): Promise<void> {
    const id = this.scope.visit;
    if (!id || !this.scope.notesChanged || this.scope.notesTooLong) return;
    this.scope.saving = true;
    try {
      this.showRow((await new VisitUpdate({ id, fields: { notes: this.scope.notesDraft.trim() } }).run(apiSession())).visit);
      this.screen?.refresh();
    } finally {
      this.scope.saving = false;
    }
  }

  protected async onOpenPet(): Promise<void> {
    if (!this.scope.petId) return;
    const keys = new PetDetailKeys(this.app);
    keys.petId = this.scope.petId;
    await keys.flip();
  }

  protected async onRetry(): Promise<void> {
    if (!this.scope.visit) return;
    this.requested = 0;
    this.ensureLoaded(this.scope.visit);
  }

  // :: Loading

  private ensureLoaded(id: number): void {
    if (this.requested === id) return;
    this.requested = id;
    const token = ++this.pending;
    this.scope.loading = true;
    void this.deliver(
      Promise.all([new VisitGet({ id }).run(apiSession()).then(({ visit }) => visit), this.usersOnce()]),
      ([row]) => {
        if (token !== this.pending) return;
        this.scope.loading = false;
        this.scope.failure = '';
        this.showRow(row);
      },
      (caught) => {
        if (token !== this.pending) return;
        this.requested = 0;
        this.scope.loading = false;
        this.scope.failure =
          caught instanceof ApiError && caught.status === 404
            ? t('schedule.visit.notFound', { id })
            : t('schedule.visit.openFailed', { message: caught instanceof Error ? caught.message : String(caught) });
      },
    );
  }

  private async usersOnce(): Promise<User[]> {
    this.users ??= (await new UserQuery().run(apiSession())).users;
    return this.users;
  }

  private showRow(row: VisitRow): void {
    const scope = this.scope;
    const draftUntouched = !scope.notesChanged;
    scope.petId = row.petId;
    scope.petName = row.petName;
    scope.customerName = row.customerName;
    scope.professionalName = row.professionalName;
    scope.serviceNames = row.serviceNames;
    scope.start = row.start;
    scope.end = row.end;
    scope.status = row.status;
    scope.color = row.color;
    scope.price = row.price;
    scope.photoUrl = new PetImageGet({ id: row.petId }).url(apiSession());
    scope.notes = row.notes;
    // the draft follows what was saved, unless the person was already writing
    if (draftUntouched) scope.notesDraft = row.notes.slice(0, NOTES_MAX);
    const names = new Map((this.users ?? []).map((user) => [user.id, user.name]));
    // lists redone only when they change (the view redoes each row of a new object)
    const timeline = [...row.events].reverse().map((event) => ({
      status: event.status,
      statusLabel: VISIT_STATUS_LABELS[event.status],
      when: formatDateTime(event.at),
      who: names.get(event.userId) ?? '',
      note: event.note,
    }));
    if (JSON.stringify(timeline) !== JSON.stringify(scope.timeline)) scope.timeline = timeline;
    const steps = NEXT_STATUS[row.status];
    if (steps.join() !== scope.steps.map((step) => step.status).join()) {
      scope.steps = steps.map((status) => ({ status, label: STATUS_ACTION_LABELS[status] }));
    }
  }
}
