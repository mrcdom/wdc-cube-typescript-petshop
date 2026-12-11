/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Scope of `/store/settings/user` (User): registration, profile, units and password.
 */
import { Observable, observe, Scope } from 'wdc-cube';
import { t } from '../../../../../i18n/i18n';

/** A checkable unit. */
export interface UnitCheck {
  id: number;
  label: string;
  checked: boolean;
}

/** User dialog (`/store/settings/user`). */
@Observable
export class SettingsUserScope extends Scope {
  /** Window title. */
  @observe() title = t('settings.user.titleNew');
  /** User (from the address; empty: new). */
  @observe() user?: number;
  /** The session's own user (does not change their profile nor delete themselves). */
  @observe() isSelf = false;
  @observe() loading = false;
  @observe() name = '';
  @observe() login = '';
  @observe() profileOptions: readonly string[] = [];
  @observe() profileIndex = 1;
  @observe() units: UnitCheck[] = [];
  /** New password (empty: does not change). */
  @observe() password = '';
  @observe() saving = false;
  @observe() confirmingDelete = false;
  /** Notice; kept on a navigation failure (rule 18). */
  @observe({ kept: true }) message = '';

  onSave = Scope.ASYNC_ACTION;
  onAskDelete = Scope.ASYNC_ACTION;
  onCancelDelete = Scope.ASYNC_ACTION;
  onDelete = Scope.ASYNC_ACTION;
  /** Closes the dialog (back to Settings). */
  onClose = Scope.ASYNC_ACTION;
  onSyncName: (value: string) => void = () => {};
  onSyncLogin: (value: string) => void = () => {};
  onSyncProfile: (index: number) => void = () => {};
  onSyncUnit: (id: number, checked: boolean) => void = () => {};
  onSyncPassword: (value: string) => void = () => {};

  get isNew(): boolean {
    return this.user === undefined;
  }

  /** Password hint. */
  get passwordHint(): string {
    return t(this.isNew ? 'settings.user.passwordNew' : 'settings.user.passwordKeep');
  }
}
