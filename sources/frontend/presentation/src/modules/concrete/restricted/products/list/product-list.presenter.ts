/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Presenter de `/store/products/list`: a grade de produtos do servidor no modo controlado. Os filtros,
 * a ordem e a página são do conceito (o endereço); cada mudança volta ao conceito, atualiza o
 * endereço e pede a página, com ficha de pedido (regra 6).
 */
import { t } from '../../../../../i18n/i18n';
import { CubePresenter, untracked, type FlipIntent } from 'wdc-cube';
import { PAGE_SIZES, type NumberRange, type Page, type PageSize } from '../../../../../domain/index';
import type { RootPresenter } from '../../../../root.presenter';
import type { RestrictedPresenter } from '../../restricted.presenter';
import { clampPrice, gridQueryOf, sameSort, sortOfGrid, type GridQuery, type StockFilter } from '../catalog-format';
import { apiSession } from '../../../../../infra/index';
import { ProductImageGet } from 'petshop-shared-api';
import { productQuery } from '../products.query';
import type { ProductsPresenter, ProductsWhere } from '../products.presenter';
import { PRODUCT_SORT_FIELDS, productGridRow } from '../products-table';
import type { CategoryRow, ProductRow, TagRow } from '../products.types';
import { ProductCategoriesKeys } from '../categories/product-categories.key';
import { ProductDetailKeys } from '../detail/product-detail.key';
import { ProductImportKeys } from './import/product-import.key';
import { ProductListKeys } from './product-list.key';
import { ProductListScope } from './product-list.scope';

/** Lista de produtos. */
export class ProductListPresenter extends CubePresenter<RootPresenter, ProductListScope> {
  private concept: ProductsPresenter | undefined;
  private shell: RestrictedPresenter | undefined;
  // a assinatura do que está na grade: voltar de um diálogo com a mesma não recarrega (regra 17)
  private loadedFor: string | undefined;
  // ficha de pedido: só cresce e não volta num flip que falha (regra 18)
  private pending = 0;
  // a última página recebida: a linha clicada viaja como atributo para a ficha
  private lastPage: Page<ProductRow> | undefined;

  constructor(app: RootPresenter) {
    // outside the journal: see NEW_SCOPE_NOTE in modules/links.ts
    super(
      app,
      untracked(() => new ProductListScope()),
    );
  }

  override async applyParameters(intent: FlipIntent, initialization: boolean, _last: boolean): Promise<boolean> {
    const keys = new ProductListKeys(this.app, intent);
    // em toda chamada: quem decide os donos (e o slot, usado direto das keys) é o nível de cima (regra 1)
    this.concept = keys.concept;
    this.shell = keys.owner;
    keys.list = this;

    if (initialization) {
      const scope = this.scope;
      scope.onSyncSearch = (text) => untracked(() => (scope.searchText = text));
      scope.onSearch = this.action(this.onSearch);
      scope.onSelectCategory = this.action(this.onSelectCategory);
      scope.onToggleTag = this.action(this.onToggleTag);
      scope.onPriceRange = this.action(this.onPriceRange);
      scope.onStockFilter = this.action(this.onStockFilter);
      scope.onRemoveFilter = this.action(this.onRemoveFilter);
      scope.onClearFilters = this.action(this.onClearFilters);
      scope.onQuery = this.action(this.onQuery);
      scope.onOpen = this.action(this.onOpen);
      scope.onNew = this.action(this.onNew);
      scope.onImport = this.action(this.onImport);
      scope.onCategories = this.action(this.onCategories);
      scope.onRefresh = this.action(this.onRefresh);
    }

    this.show(this.where);
    keys.parentSlot(this.scope);

    if (initialization) this.afterCommit(() => this.loadLookups());
    // a mesma consulta já na grade (volta de um diálogo): nada a buscar
    if (this.loadedFor !== this.signature()) this.afterCommit(() => this.reload());
    return true;
  }

  /** Quem mudou o catálogo avisa (importação): recarrega a página e as tabelas de apoio. */
  refresh(): void {
    this.concept?.forget();
    this.loadLookups();
    this.reload();
  }

  private get where(): ProductsWhere {
    return this.concept!.where;
  }

  /** O estado do endereço no scope (o que a view mostra). */
  private show(where: ProductsWhere): void {
    const scope = this.scope;
    // o campo volta à busca aplicada só quando ela muda: passar pelo caminho (abrir e fechar a
    // importação) não apaga o que foi digitado e ainda não aplicado
    if (where.search !== scope.search) scope.searchText = where.search ?? '';
    scope.search = where.search;
    scope.category = where.category;
    scope.selectedTags = where.tags;
    scope.price = where.price;
    scope.stock = where.stock;
    scope.query = gridQueryOf(where.page, where.size, where.sort);
    this.markTags(where.tags);
    const units = this.app.session?.units ?? [];
    scope.unitName = units.find((unit) => unit.id === this.shell?.unitId)?.name ?? '';
  }

  /** Muda o estado (no conceito), redesenha, atualiza o endereço e pede a página. */
  private go(change: Partial<ProductsWhere>): void {
    const where = { ...this.where, ...change };
    // um filtro novo começa na primeira página
    if (!('page' in change)) where.page = 1;
    this.concept!.moveTo(where);
    this.show(where);
    this.updateHistory(); // mesmo place: estado + updateHistory, sem flip (regra 7)
    this.reload();
  }

  protected async onSearch(): Promise<void> {
    const text = this.scope.searchText.trim().slice(0, 80);
    this.go({ search: text || undefined });
  }

  protected async onSelectCategory(id: number | undefined): Promise<void> {
    if (id === this.where.category) return;
    this.go({ category: id });
  }

  protected async onToggleTag(tag: string): Promise<void> {
    const tags = this.where.tags.includes(tag) ? this.where.tags.filter((t) => t !== tag) : [...this.where.tags, tag].slice(0, 12);
    this.go({ tags });
  }

  protected async onPriceRange(range: NumberRange | undefined): Promise<void> {
    const price = clampPrice(range);
    const current = this.where.price;
    if (price?.min === current?.min && price?.max === current?.max) return;
    this.go({ price });
  }

  protected async onStockFilter(stock: StockFilter | undefined): Promise<void> {
    if (stock === this.where.stock) return;
    this.go({ stock });
  }

  protected async onRemoveFilter(id: string): Promise<void> {
    if (id === 'search') this.go({ search: undefined });
    else if (id === 'category') this.go({ category: undefined });
    else if (id === 'price') this.go({ price: undefined });
    else if (id === 'stock') this.go({ stock: undefined });
    else if (id.startsWith('tag:')) this.go({ tags: this.where.tags.filter((tag) => tag !== id.slice(4)) });
  }

  protected async onClearFilters(): Promise<void> {
    this.go({ search: undefined, category: undefined, tags: [], price: undefined, stock: undefined });
  }

  /** O pedido da grade: a ordem e o tamanho mudam a primeira página; senão, vale a página pedida. */
  protected async onQuery(query: GridQuery): Promise<void> {
    const where = this.where;
    const sort = sortOfGrid(query.sorting, PRODUCT_SORT_FIELDS);
    const size: PageSize = (PAGE_SIZES as readonly number[]).includes(query.pageSize) ? (query.pageSize as PageSize) : where.size;
    const page = !sameSort(sort, where.sort) || size !== where.size ? 1 : Math.max(1, query.pageIndex + 1);
    if (page === where.page && size === where.size && sameSort(sort, where.sort)) return;
    this.go({ sort, size, page });
  }

  protected async onOpen(id: number): Promise<void> {
    const keys = new ProductDetailKeys(this.app); // from the state: the list comes back filtered
    keys.product = id;
    const row = this.lastPage?.items.find((item) => item.id === id);
    if (row) keys.row = row; // atributo: dado em mãos, não vai ao endereço
    await keys.flip();
  }

  protected async onNew(): Promise<void> {
    const keys = new ProductDetailKeys(this.app);
    keys.product = undefined;
    keys.tab = undefined;
    await keys.flip();
  }

  protected async onImport(): Promise<void> {
    await new ProductImportKeys(this.app).flip();
  }

  protected async onCategories(): Promise<void> {
    const keys = new ProductCategoriesKeys(this.app);
    keys.focus = this.where.category;
    await keys.flip();
  }

  protected async onRefresh(): Promise<void> {
    this.refresh();
  }

  /** A assinatura da consulta (filtros, ordem, página e unidade). */
  private signature(): string {
    return JSON.stringify([this.where, this.shell?.unitId]);
  }

  /** Pede a página da consulta atual; a resposta chega pela fila (`deliver`) e a mais nova vence. */
  private reload(): void {
    const where = this.where;
    const signature = this.signature();
    const token = ++this.pending;
    this.loadedFor = undefined; // até a resposta chegar, não há lista válida
    this.scope.loading = true;
    const answer = productQuery({
      search: where.search,
      category: where.category,
      tags: where.tags,
      price: where.price,
      stock: where.stock,
      page: where.page - 1,
      size: where.size,
      sort: where.sort,
      unitId: this.shell?.unitId,
    })
      .run(apiSession())
      .then((outcome) => outcome.page);
    void this.deliver(
      answer,
      (page) => {
        if (token !== this.pending) return; // perdeu a corrida: fica quieta
        this.lastPage = page;
        this.scope.rows = page.items.map((item) => productGridRow(item, new ProductImageGet().id(item.id).url(apiSession())));
        this.scope.total = page.total;
        this.scope.error = undefined;
        this.scope.loading = false;
        this.loadedFor = signature;
        // o servidor leva uma página além da última para a última: o endereço acompanha
        if (page.page + 1 !== where.page && page.total > 0) {
          const fixed = { ...this.where, page: page.page + 1 };
          this.concept!.moveTo(fixed);
          this.scope.query = gridQueryOf(fixed.page, fixed.size, fixed.sort);
          this.loadedFor = this.signature();
          this.updateHistory();
        }
      },
      (caught) => {
        if (token !== this.pending) return;
        this.scope.loading = false;
        this.scope.error = t('products.list.loadFailed');
        this.app.unexpected(t('products.list.loadFailed'), caught);
      },
    );
  }

  /** Categorias e tags (do conceito, lidas uma vez). */
  private loadLookups(): void {
    const concept = this.concept;
    if (!concept) return;
    void this.deliver(
      Promise.all([concept.categories(), concept.tags()]),
      ([categories, tags]) => this.showLookups(categories, tags),
      (caught) => this.app.unexpected(t('products.list.lookupsFailed'), caught),
    );
  }

  private showLookups(categories: CategoryRow[], tags: TagRow[]): void {
    this.scope.categories = categories.map((c) => ({ id: c.id, parentId: c.parentId, name: c.name, count: c.productCount }));
    this.scope.tags = tags.map((t) => ({ tag: t.tag, label: t.label, count: t.count, selected: this.where.tags.includes(t.tag) }));
  }

  /** As tags escolhidas, marcadas na nuvem (lista nova só se mudou). */
  private markTags(selected: readonly string[]): void {
    const tags = this.scope.tags;
    if (tags.every((t) => t.selected === selected.includes(t.tag))) return;
    this.scope.tags = tags.map((t) => ({ ...t, selected: selected.includes(t.tag) }));
  }
}
