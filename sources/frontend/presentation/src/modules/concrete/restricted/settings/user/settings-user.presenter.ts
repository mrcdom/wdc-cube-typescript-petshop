/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Presenter of `/store/settings/user` (User, dialog place): the user goes in the address (without it, a
 * new one); the typed password does not (it is discarded). Saving or deleting notifies the Settings list.
 */
import { UserCreate, UserDelete, UserGet, UserUpdate } from 'petshop-shared-api';
import { CubePresenter, NOOP_VOID, Scope, untracked, type FlipIntent, type ScopeSlot } from 'wdc-cube';
import { profileLabel, PROFILES, type User } from '../../../../../domain/index';
import { t } from '../../../../../i18n/i18n';
import { apiSession } from '../../../../../infra/index';
import type { RootPresenter } from '../../../../root.presenter';
import { SettingsKeys } from '../settings.key';
import type { SettingsPresenter } from '../settings.presenter';
import { SettingsUserKeys } from './settings-user.key';
import { SettingsUserScope } from './settings-user.scope';

const message = (caught: unknown) => (caught instanceof Error ? caught.message : String(caught));

/** User dialog. */
export class SettingsUserPresenter extends CubePresenter<RootPresenter, SettingsUserScope> {
  /** A field, not only in the keys: read from the keys in applyParameters, but release() needs it to remove the dialog. */
  private dialogSlot: ScopeSlot = NOOP_VOID;
  private screen: SettingsPresenter | undefined;
  /** The user at hand (in the journal). */
  private readonly loaded = Scope.property(this.scope, '\u0000');

  constructor(app: RootPresenter) {
    // outside the journal: see NEW_SCOPE_NOTE in modules/links.ts
    super(
      app,
      untracked(() => new SettingsUserScope()),
    );
  }

  override release(): void {
    // without this, the dialog stays drawn after leaving the path (rule 12); but only if the slot
    // is still its own: from one dialog to another, the new one already holds it when this one leaves (see modules/links.ts)
    if (this.app.scope.dialog === this.scope) this.dialogSlot(undefined);
    super.release();
  }

  override async applyParameters(intent: FlipIntent, initialization: boolean, _last: boolean): Promise<boolean> {
    const keys = new SettingsUserKeys(this.app, intent);
    // on every call: the slot and the screen below come from the level above (rule 1)
    this.dialogSlot = keys.dialogSlot;
    this.screen = keys.screen;
    if (initialization) this.bind();
    this.scope.user = keys.user;
    this.dialogSlot(this.scope);
    const signature = String(keys.user ?? 'new');
    if (signature !== this.loaded()) {
      this.loaded(signature);
      this.scope.message = '';
      this.scope.confirmingDelete = false;
      this.scope.password = '';
      if (keys.user === undefined) this.show(undefined);
      else {
        this.scope.loading = true;
        const id = keys.user;
        this.afterCommit(() => this.load(id));
      }
    }
    return true;
  }

  override publishParameters(intent: FlipIntent): void {
    const keys = new SettingsUserKeys(this.app, intent);
    keys.user = this.scope.user;
  }

  private bind(): void {
    const scope = this.scope;
    scope.profileOptions = PROFILES.map((profile) => profileLabel(profile));
    scope.onSave = this.action(this.onSave);
    scope.onAskDelete = this.action(async () => {
      this.scope.confirmingDelete = true;
    });
    scope.onCancelDelete = this.action(async () => {
      this.scope.confirmingDelete = false;
    });
    scope.onDelete = this.action(this.onDelete);
    scope.onClose = this.action(this.onClose);
    // mirrors of the typing: no guard and outside the journal (rule 18)
    scope.onSyncName = (value) => untracked(() => (scope.name = value));
    scope.onSyncLogin = (value) => untracked(() => (scope.login = value.toLowerCase()));
    scope.onSyncProfile = (index) => untracked(() => (scope.profileIndex = index));
    scope.onSyncPassword = (value) => untracked(() => (scope.password = value));
    scope.onSyncUnit = (id, checked) => untracked(() => (scope.units = scope.units.map((unit) => (unit.id === id ? { ...unit, checked } : unit))));
  }

  /** The user's record, in a keyed deliver: an older answer, or its failure, is dropped, and so is one after release. */
  private async load(id: number): Promise<void> {
    await this.deliver(
      'user',
      new UserGet({ id }).run(apiSession()).then(({ user }) => user),
      (user) => this.show(user),
      (caught) => {
        this.scope.loading = false;
        this.scope.message = message(caught);
        this.loaded('\u0000');
      },
    );
  }

  private show(user: User | undefined): void {
    const session = this.app.session;
    const units = session?.units ?? [];
    this.scope.loading = false;
    this.scope.title = user ? t('settings.user.title', { name: user.name }) : t('settings.user.titleNew');
    this.scope.isSelf = !!user && user.id === session?.user.id;
    this.scope.name = user?.name ?? '';
    this.scope.login = user?.login ?? '';
    this.scope.profileIndex = PROFILES.indexOf(user?.profile ?? 'receptionist');
    // the checkboxes that did not change stay the same objects (rule 16: the view does not redo the rows on every save)
    const previous = this.scope.units;
    const next = units.map((unit) => {
      const checked = user ? user.unitIds.includes(unit.id) : unit.id === units[0]?.id;
      const same = previous.find((option) => option.id === unit.id && option.label === unit.name && option.checked === checked);
      return same ?? { id: unit.id, label: unit.name, checked };
    });
    if (next.length !== previous.length || next.some((option, index) => option !== previous[index])) this.scope.units = next;
  }

  protected async onSave(): Promise<void> {
    const scope = this.scope;
    const name = scope.name.trim();
    const unitIds = scope.units.filter((unit) => unit.checked).map((unit) => unit.id);
    const profile = PROFILES[scope.profileIndex];
    let problem = '';
    if (name.length < 3) problem = t('settings.user.nameRequired');
    else if (scope.isNew && !/^[a-z0-9._-]{3,20}$/.test(scope.login)) problem = t('settings.user.loginInvalid');
    else if (!profile) problem = t('settings.user.profileRequired');
    else if (!unitIds.length) problem = t('settings.user.unitRequired');
    else if ((scope.isNew || scope.password) && scope.password.length < 6) problem = t('settings.user.passwordShort');
    if (problem || !profile) {
      scope.message = problem;
      return;
    }
    scope.saving = true;
    let savedSelf: User | undefined;
    try {
      const fields = { name, profile, unitIds, ...(scope.password && { password: scope.password }) };
      const { user: saved } =
        scope.user === undefined
          ? await new UserCreate({ fields: { ...fields, login: scope.login } }).run(apiSession())
          : await new UserUpdate({ id: scope.user, fields }).run(apiSession());
      this.screen?.refreshUsers(); // whoever changes the data notifies the list's owner (rule 17)
      scope.message = '';
      if (scope.isNew) {
        this.loaded(String(saved.id));
        scope.user = saved.id;
        this.updateHistory({ replace: true }); // it got an id: completes the address on screen (Back skips the empty form)
      }
      this.show(saved);
      scope.password = '';
      scope.message = t('settings.user.saved');
      if (scope.isSelf) savedSelf = saved;
    } catch (caught) {
      scope.message = message(caught);
    } finally {
      scope.saving = false;
    }
    // the user themselves (name, units, profile) is in the session: the shell rereads it, last, because it may
    // travel (lost unit, profile that no longer sees Settings)
    if (!savedSelf) return;
    await this.screen?.sessionChanged();
    // the unit checkboxes come from the session: with it reread, the dialog (if it stays open) shows them again
    if (this.app.scope.dialog === this.scope) this.show(savedSelf);
  }

  protected async onDelete(): Promise<void> {
    const id = this.scope.user;
    this.scope.confirmingDelete = false;
    if (id === undefined) return;
    try {
      await new UserDelete({ id }).run(apiSession());
    } catch (caught) {
      this.scope.message = message(caught);
      return;
    }
    this.screen?.refreshUsers();
    await new SettingsKeys(this.app).flip({ replace: true }); // in place of the user that is gone
  }

  /** Back to Settings, as they are (keys from the state). */
  protected async onClose(): Promise<void> {
    await new SettingsKeys(this.app).flip({ replace: true }); // closing: in place of the dialog, as Back would
  }
}
