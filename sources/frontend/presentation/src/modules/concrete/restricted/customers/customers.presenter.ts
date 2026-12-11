/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Presenter do conceito `/store/customers`: dono dos parâmetros da lista e da ficha, irmãs (padrão do conceito). Não desenha.
 */
import { CubePresenter, Scope, untracked, type FlipIntent } from 'wdc-cube';
import { type SortTerm } from '../../../../domain/index';
import type { RootPresenter } from '../../../root.presenter';
import { CustomersKeys } from './customers.key';
import type { CustomerStatus } from './customers-table';
import { CustomersScope } from './customers.scope';
import { CustomerListKeys } from './list/customer-list.key';

/** O que o conceito guarda (e publica). */
export interface CustomersWhere {
  /** Busca. */
  search: string | undefined;
  /** Página. */
  page: number;
  /** Ordem. */
  sort: SortTerm[];
  /** Situação. */
  status: CustomerStatus | undefined;
}

/** Conceito tutores: guarda, checa a seção e leva à lista quando é o fim do caminho. */
export class CustomersPresenter extends CubePresenter<RootPresenter, CustomersScope> {
  // Num Scope.property: um flip que falha devolve o valor (regra 18).
  private readonly at = Scope.property<CustomersWhere>(this.scope, { search: undefined, page: 1, sort: [], status: undefined });

  constructor(app: RootPresenter) {
    super(
      app,
      untracked(() => new CustomersScope()),
    );
  }

  override async applyParameters(intent: FlipIntent, _initialization: boolean, last: boolean): Promise<boolean> {
    const keys = new CustomersKeys(this.app, intent);
    if (!(await keys.owner?.allowEntry('customers', intent))) return false;
    keys.concept = this;
    this.at({ search: keys.search, page: keys.page, sort: keys.sort, status: keys.status });
    if (last) {
      // parar no conceito não é um estado: vai à composição padrão, com a intenção em trânsito
      await this.app.flipToIntent(intent.redirect(CustomerListKeys.place));
      return false;
    }
    return true;
  }

  override publishParameters(intent: FlipIntent): void {
    const keys = new CustomersKeys(this.app, intent);
    const at = this.at();
    keys.search = at.search;
    keys.page = at.page;
    keys.sort = at.sort;
    keys.status = at.status;
  }

  /** O que o conceito guarda agora. */
  get where(): CustomersWhere {
    return this.at();
  }

  /** A lista devolve o estado ao dono antes de `updateHistory` (padrão do conceito). */
  moveTo(where: CustomersWhere): void {
    this.at(where);
  }
}
