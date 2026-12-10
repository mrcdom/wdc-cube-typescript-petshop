/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Presenter do conceito `/loja/fornecedores`: dono dos parâmetros da lista e da ficha, irmãs (padrão do conceito). Não desenha.
 */
import { CubePresenter, Scope, untracked, type FlipIntent } from 'wdc-cube';
import type { RootPresenter } from '../../../root.presenter';
import { SuppliersKeys } from './suppliers.key';
import { SuppliersScope } from './suppliers.scope';
import { SupplierListKeys } from './list/supplier-list.key';

/** O que o conceito guarda (e publica). */
export interface SuppliersWhere {
  /** Busca. */
  search: string | undefined;
  /** Página. */
  page: number;
}

/** Conceito fornecedores: guarda, checa a seção e leva à lista quando é o fim do caminho. */
export class SuppliersPresenter extends CubePresenter<RootPresenter, SuppliersScope> {
  // Num Scope.property: um flip que falha devolve o valor (regra 18).
  private readonly at = Scope.property<SuppliersWhere>(this.scope, { search: undefined, page: 1 });

  constructor(app: RootPresenter) {
    super(
      app,
      untracked(() => new SuppliersScope()),
    );
  }

  override async applyParameters(intent: FlipIntent, _initialization: boolean, last: boolean): Promise<boolean> {
    const keys = new SuppliersKeys(this.app, intent);
    if (!(await keys.owner?.allowEntry('fornecedores', intent))) return false;
    keys.concept = this;
    this.at({ search: keys.search, page: keys.page });
    if (last) {
      // parar no conceito não é um estado: vai à composição padrão, com a intenção em trânsito
      await this.app.flipToIntent(intent.redirect(SupplierListKeys.place));
      return false;
    }
    return true;
  }

  override publishParameters(intent: FlipIntent): void {
    const keys = new SuppliersKeys(this.app, intent);
    const at = this.at();
    keys.search = at.search;
    keys.page = at.page;
  }

  /** O que o conceito guarda agora. */
  get where(): SuppliersWhere {
    return this.at();
  }

  /** A lista devolve o estado ao dono antes de `updateHistory` (padrão do conceito). */
  moveTo(where: SuppliersWhere): void {
    this.at(where);
  }
}
