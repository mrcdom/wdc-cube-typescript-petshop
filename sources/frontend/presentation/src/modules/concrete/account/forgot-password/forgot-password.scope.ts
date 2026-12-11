/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Scope of password recovery.
 */
import { Observable, observe, Scope } from 'wdc-cube';

/** Password recovery (simulated). */
@Observable
export class ForgotPasswordScope extends Scope {
  @observe() login = '';
  @observe() busy = false;
  /** Kept: the sent notice survives a failed flip. */
  @observe({ kept: true }) message?: string;

  onSyncLogin = Scope.SYNC_ACTION_STRING;
  onSend = Scope.ASYNC_ACTION;
  onBack = Scope.ASYNC_ACTION;

  /** Can request. */
  get canSend(): boolean {
    return !this.busy && this.login.trim() !== '';
  }
}
