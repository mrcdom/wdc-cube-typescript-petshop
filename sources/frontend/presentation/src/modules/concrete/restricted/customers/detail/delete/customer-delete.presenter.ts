/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Presenter of `/store/customers/detail/delete` (Delete customer): confirms and deletes. A customer with
 * visits or purchases does not go (409): the refusal stays in the dialog.
 */
import { CubePresenter, NOOP_VOID, untracked, type FlipIntent, type ScopeSlot } from 'wdc-cube';
import { ApiError } from '../../../../../../domain/index';
import type { RootPresenter } from '../../../../../root.presenter';
import { CustomerListKeys } from '../../list/customer-list.key';
import { CustomerDetailKeys } from '../customer-detail.key';
import { CustomerDeleteKeys } from './customer-delete.key';
import { CustomerDeleteScope } from './customer-delete.scope';
import { apiSession } from '../../../../../../infra/index';
import { CustomerDelete } from 'petshop-shared-api';

/** Profiles that delete customers. */
const DELETERS = ['manager', 'receptionist'];

/** Delete customer dialog. */
export class CustomerDeletePresenter extends CubePresenter<RootPresenter, CustomerDeleteScope> {
  /** A field, not only in the keys: read from the keys in applyParameters, but release() needs it to remove the dialog. */
  private dialogSlot: ScopeSlot = NOOP_VOID;

  constructor(app: RootPresenter) {
    // outside the journal: see NEW_SCOPE_NOTE in modules/links.ts
    super(
      app,
      untracked(() => new CustomerDeleteScope()),
    );
  }

  override release(): void {
    // without this, the dialog stays drawn after leaving the path (rule 12); but only if the slot
    // is still its own: from one dialog to another, the new one already holds it when this one leaves (see modules/links.ts)
    if (this.app.scope.dialog === this.scope) this.dialogSlot(undefined);
    super.release();
  }

  override async applyParameters(intent: FlipIntent, initialization: boolean, _last: boolean): Promise<boolean> {
    const keys = new CustomerDeleteKeys(this.app, intent);
    // on every call: the level above decides the slot and the record (rule 1)
    this.dialogSlot = keys.dialogSlot;
    const detail = keys.detail;
    if (initialization) {
      this.scope.onClose = this.action(this.onClose);
      this.scope.onConfirm = this.action(this.onConfirm);
      this.scope.allowed = DELETERS.includes(this.app.session?.user.profile ?? '');
    }
    this.scope.customer = keys.customer;
    // the name and the pet count come from the record, which already has them (or will: the dialog reads what it shows)
    this.scope.card = detail?.scope;
    this.dialogSlot(this.scope);
    return true;
  }

  /** Back to the record, as it is (keys from the state): cancelling reloads nothing. */
  protected async onClose(): Promise<void> {
    await new CustomerDetailKeys(this.app).flip({ replace: true }); // closing: in place of the dialog, as Back would
  }

  protected async onConfirm(): Promise<void> {
    const id = this.scope.customer;
    if (id === undefined || this.scope.deleting || !this.scope.allowed) return;
    this.scope.deleting = true;
    this.scope.error = undefined;
    try {
      await new CustomerDelete({ id }).run(apiSession());
      // the record is gone, and so is its place in the history: one flip to the list replaces the record with
      // everything under it (this dialog, its tabs), so Back from the list does not pass through it. The concept's
      // list comes back with its filters and fetches again (it is another presenter).
      await new CustomerListKeys(this.app).flip({ replace: CustomerDetailKeys.place });
    } catch (caught) {
      if (caught instanceof ApiError && (caught.status === 409 || caught.status === 403 || caught.status === 404)) {
        this.scope.error = caught.message;
      } else {
        throw caught;
      }
    } finally {
      this.scope.deleting = false;
    }
  }
}
