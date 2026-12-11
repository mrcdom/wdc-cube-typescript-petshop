/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Presenter de `/store/customers/detail/delete` (Excluir tutor): confirma e exclui. Tutor com
 * atendimentos ou compras não sai (409): a recusa fica no diálogo.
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

/** Perfis que excluem tutores. */
const DELETERS = ['manager', 'receptionist'];

/** Diálogo excluir tutor. */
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
    // em toda chamada: quem decide o slot e a ficha é o nível de cima (regra 1)
    this.dialogSlot = keys.dialogSlot;
    const detail = keys.detail;
    if (initialization) {
      this.scope.onClose = this.action(this.onClose);
      this.scope.onConfirm = this.action(this.onConfirm);
      this.scope.allowed = DELETERS.includes(this.app.session?.user.profile ?? '');
    }
    this.scope.customer = keys.customer;
    // o nome e a contagem de pets vêm da ficha, que já os tem (ou terá: o diálogo lê o que ela mostra)
    this.scope.card = detail?.scope;
    this.dialogSlot(this.scope);
    return true;
  }

  /** Volta à ficha, como ela está (keys a partir do estado): cancelar não recarrega nada. */
  protected async onClose(): Promise<void> {
    await new CustomerDetailKeys(this.app).flip();
  }

  protected async onConfirm(): Promise<void> {
    const id = this.scope.customer;
    if (id === undefined || this.scope.deleting || !this.scope.allowed) return;
    this.scope.deleting = true;
    this.scope.error = undefined;
    try {
      await new CustomerDelete().id(id).run(apiSession());
      // a lista do conceito volta com os filtros dela e busca de novo (é outro presenter)
      await new CustomerListKeys(this.app).flip();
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
