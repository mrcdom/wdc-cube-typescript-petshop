/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Presenter de `/store/suppliers/list`: a grade de fornecedores do servidor. A busca e a página
 * são do conceito (o endereço); cada mudança volta ao conceito e atualiza o endereço.
 */
import { CubePresenter, untracked, type FlipIntent } from 'wdc-cube';
import { t } from '../../../../../i18n/i18n';
import type { RootPresenter } from '../../../../root.presenter';
import { gridQueryOf, type GridQuery } from '../../products/catalog-format';
import { supplierGridRow } from '../supplier-format';
import { SupplierQuery, type PageSize } from 'petshop-shared-api';
import { apiSession } from '../../../../../infra/index';
import type { SuppliersPresenter, SuppliersWhere } from '../suppliers.presenter';
import { SupplierDetailKeys } from '../detail/supplier-detail.key';
import { SupplierListKeys } from './supplier-list.key';
import { SUPPLIER_PAGE_SIZE, SupplierListScope } from './supplier-list.scope';

/** Lista de fornecedores. */
export class SupplierListPresenter extends CubePresenter<RootPresenter, SupplierListScope> {
  private concept: SuppliersPresenter | undefined;
  private pending = 0;
  private loadedFor: string | undefined;

  constructor(app: RootPresenter) {
    // outside the journal: see NEW_SCOPE_NOTE in modules/links.ts
    super(
      app,
      untracked(() => new SupplierListScope()),
    );
  }

  override async applyParameters(intent: FlipIntent, initialization: boolean, _last: boolean): Promise<boolean> {
    const keys = new SupplierListKeys(this.app, intent);
    // on every call: the level above decides the owner (and the slot, used straight from the keys) (rule 1)
    this.concept = keys.concept;
    if (initialization) {
      const scope = this.scope;
      scope.onSyncSearch = (text) => untracked(() => (scope.searchText = text));
      scope.onSearch = this.action(this.onSearch);
      scope.onClearSearch = this.action(this.onClearSearch);
      scope.onQuery = this.action(this.onQuery);
      scope.onOpen = this.action(this.onOpen);
      scope.onNew = this.action(this.onNew);
    }
    this.show(this.where);
    keys.parentSlot(this.scope);
    if (this.loadedFor !== JSON.stringify(this.where)) this.afterCommit(() => this.reload());
    return true;
  }

  private get where(): SuppliersWhere {
    return this.concept!.where;
  }

  private show(where: SuppliersWhere): void {
    this.scope.search = where.search;
    this.scope.searchText = where.search ?? '';
    this.scope.query = gridQueryOf(where.page, SUPPLIER_PAGE_SIZE, []);
  }

  private go(where: SuppliersWhere): void {
    this.concept!.moveTo(where);
    this.show(where);
    this.updateHistory(); // same place: state + updateHistory (rule 7)
    this.reload();
  }

  protected async onSearch(): Promise<void> {
    const search = this.scope.searchText.trim().slice(0, 80) || undefined;
    if (search === this.where.search) return;
    this.go({ search, page: 1 });
  }

  protected async onClearSearch(): Promise<void> {
    this.go({ search: undefined, page: 1 });
  }

  protected async onQuery(query: GridQuery): Promise<void> {
    const page = Math.max(1, query.pageIndex + 1);
    if (page === this.where.page) return;
    this.go({ ...this.where, page });
  }

  protected async onOpen(id: number): Promise<void> {
    const keys = new SupplierDetailKeys(this.app); // do estado: a lista volta na mesma página
    keys.supplier = id;
    await keys.flip();
  }

  protected async onNew(): Promise<void> {
    const keys = new SupplierDetailKeys(this.app);
    keys.supplier = undefined;
    await keys.flip();
  }

  private reload(): void {
    const where = this.where;
    const token = ++this.pending;
    this.loadedFor = undefined;
    this.scope.loading = true;
    void this.deliver(
      new SupplierQuery()
        .search(where.search)
        .page(where.page - 1)
        .size(SUPPLIER_PAGE_SIZE as PageSize)
        .run(apiSession())
        .then((o) => o.page),
      (page) => {
        if (token !== this.pending) return;
        this.scope.rows = page.items.map(supplierGridRow);
        this.scope.total = page.total;
        this.scope.error = undefined;
        this.scope.loading = false;
        this.loadedFor = JSON.stringify(where);
        // página além da última: o servidor deu a última, e o endereço acompanha
        if (page.page + 1 !== where.page && page.total > 0) {
          const fixed = { ...where, page: page.page + 1 };
          this.concept!.moveTo(fixed);
          this.scope.query = gridQueryOf(fixed.page, SUPPLIER_PAGE_SIZE, []);
          this.loadedFor = JSON.stringify(fixed);
          this.updateHistory();
        }
      },
      (caught) => {
        if (token !== this.pending) return;
        this.scope.loading = false;
        this.scope.error = t('suppliers.list.loadFailed');
        this.app.unexpected(t('suppliers.list.loadFailed'), caught);
      },
    );
  }
}
