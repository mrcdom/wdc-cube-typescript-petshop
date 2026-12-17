/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Presenter of `/store/products/list`: the server's product grid in controlled mode. The filters,
 * the order and the page belong to the concept (the address); each change goes back to the concept, updates the
 * address and requests the page, with a request ticket (rule 6). Beside the page, the panel's counts (the facets of
 * the filters: page, size and order do not change them), with a ticket of their own; their failure leaves the grid as
 * it is. The search box is a dedicated child (`ProductSearchBoxPresenter`, with the suggestions).
 */
import { t } from '../../../../../i18n/i18n';
import { CubePresenter, untracked, type FlipIntent } from 'wdc-cube';
import { PAGE_SIZES, type NumberRange, type Page, type PageSize } from '../../../../../domain/index';
import type { RootPresenter } from '../../../../root.presenter';
import type { RestrictedPresenter } from '../../restricted.presenter';
import { clampPrice, gridQueryOf, sameSort, sortOfGrid, type GridQuery, type StockFilter } from '../catalog-format';
import { apiSession } from '../../../../../infra/index';
import { PRICE_BUCKETS, ProductImageGet } from 'petshop-shared-api';
import { productFacetsQuery, productQuery } from '../products.query';
import type { ProductsPresenter, ProductsWhere } from '../products.presenter';
import { PRODUCT_SORT_FIELDS, productGridRow } from '../products-table';
import type { CategoryRow, ProductRow, TagRow } from '../products.types';
import { ProductCategoriesKeys } from '../categories/product-categories.key';
import { ProductDetailKeys } from '../detail/product-detail.key';
import { ProductImportKeys } from './import/product-import.key';
import { ProductListKeys } from './product-list.key';
import { ProductListScope } from './product-list.scope';
import { bucketRange, categoryOptionsOf, tagOptionsOf } from './product-facets';
import { ProductSearchBoxPresenter } from './search-box/product-search-box.presenter';

/** Product list. */
export class ProductListPresenter extends CubePresenter<RootPresenter, ProductListScope> {
  private concept: ProductsPresenter | undefined;
  private shell: RestrictedPresenter | undefined;
  // the signature of what is in the grid: coming back from a dialog with the same one does not reload (rule 17)
  private loadedFor: string | undefined;
  // request ticket: only grows and does not come back on a failed flip (rule 18)
  private pending = 0;
  // the last page received: the clicked row travels as an attribute to the record
  private lastPage: Page<ProductRow> | undefined;
  // the filters whose facets are in hand (or on the way); their ticket (rule 6)
  private facetsFor: string | undefined;
  private facetsPending = 0;
  // the support tables as they came (the counts are drawn over them)
  private categoryRows: CategoryRow[] = [];
  private tagRows: TagRow[] = [];
  // the search box (dedicated child: created once, released with the list)
  private searchBox: ProductSearchBoxPresenter | undefined;

  constructor(app: RootPresenter) {
    // outside the journal: see NEW_SCOPE_NOTE in modules/links.ts
    super(
      app,
      untracked(() => new ProductListScope()),
    );
  }

  override async applyParameters(intent: FlipIntent, initialization: boolean, _last: boolean): Promise<boolean> {
    const keys = new ProductListKeys(this.app, intent);
    // on every call: the level above decides the owners (and the slot, used straight from the keys) (rule 1)
    this.concept = keys.concept;
    this.shell = keys.owner;
    keys.list = this;

    if (initialization) {
      const scope = this.scope;
      this.searchBox = new ProductSearchBoxPresenter(this, {
        onApply: async (search) => this.go({ search }),
        filters: () => {
          const { category, tags, price, stock } = this.where;
          return { category, tags, price, stock, unitId: this.shell?.unitId };
        },
      });
      scope.searchBox = this.searchBox.scope;
      scope.onPriceBucket = this.action(this.onPriceBucket);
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
    // the same query already in the grid (coming back from a dialog): nothing to fetch
    if (this.loadedFor !== this.signature()) this.afterCommit(() => this.reload());
    return true;
  }

  /** Whoever changed the catalog notifies (import): reloads the page and the support tables. */
  refresh(): void {
    this.concept?.forget();
    this.facetsFor = undefined;
    this.loadLookups();
    this.reload();
  }

  private get where(): ProductsWhere {
    return this.concept!.where;
  }

  /** The address state in the scope (what the view shows). */
  private show(where: ProductsWhere): void {
    const scope = this.scope;
    this.searchBox?.show(where.search);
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

  /** Changes the state (in the concept), redraws, updates the address and requests the page. */
  private go(change: Partial<ProductsWhere>): void {
    const where = { ...this.where, ...change };
    // a new filter starts on the first page
    if (!('page' in change)) where.page = 1;
    this.concept!.moveTo(where);
    this.show(where);
    this.updateHistory(); // same place: state + updateHistory, no flip (rule 7)
    this.reload();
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

  protected async onPriceBucket(index: number): Promise<void> {
    const bucket = PRICE_BUCKETS[index];
    if (!bucket) return;
    const range = bucketRange(bucket);
    const current = this.where.price;
    // the chosen bucket again: no price filter
    await this.onPriceRange(current?.min === range.min && current?.max === range.max ? undefined : range);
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

  /** The grid request: the order and the size change to the first page; otherwise, the requested page counts. */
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
    if (row) keys.row = row; // attribute: data at hand, does not go to the address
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

  /** The query signature (filters, order, page and unit). */
  private signature(): string {
    return JSON.stringify([this.where, this.shell?.unitId]);
  }

  /** What the facets depend on: the filters and the unit (not the page, the size or the order). */
  private facetsSignature(): string {
    const { search, category, tags, price, stock } = this.where;
    return JSON.stringify([search, category, tags, price, stock, this.shell?.unitId]);
  }

  /**
   * Requests the facets of the current filters, unless those are in hand (or on the way): beside the page, through the
   * queue, the newest winning. A failure drops the counts (the panel shows the catalog's), never the grid.
   */
  private reloadFacets(): void {
    const signature = this.facetsSignature();
    if (signature === this.facetsFor) return;
    this.facetsFor = signature;
    const where = this.where;
    const token = ++this.facetsPending;
    // prettier-ignore
    const answer = productFacetsQuery({
      search:   where.search,
      category: where.category,
      tags:     where.tags,
      price:    where.price,
      stock:    where.stock,
      unitId:   this.shell?.unitId,
    }).run(apiSession()).then((outcome) => outcome.facets);
    void this.deliver(
      answer,
      (facets) => {
        if (token !== this.facetsPending) return;
        this.scope.facets = facets;
        this.showCounts();
      },
      () => {
        if (token !== this.facetsPending) return;
        this.facetsFor = undefined;
        this.scope.facets = undefined;
        this.showCounts();
      },
    );
  }

  /** Requests the page of the current query; the response arrives through the queue (`deliver`) and the newest wins. */
  private reload(): void {
    this.reloadFacets();
    const where = this.where;
    const signature = this.signature();
    const token = ++this.pending;
    this.loadedFor = undefined; // until the response arrives, there is no valid list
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
        if (token !== this.pending) return; // lost the race: stays quiet
        this.lastPage = page;
        this.scope.rows = page.items.map((item) => productGridRow(item, new ProductImageGet({ id: item.id }).url(apiSession())));
        this.scope.total = page.total;
        this.scope.error = undefined;
        this.scope.loading = false;
        this.loadedFor = signature;
        // the server takes a page beyond the last to the last: the address follows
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

  /** Categories and tags (from the concept, read once). */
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
    this.categoryRows = categories;
    this.tagRows = tags;
    this.showCounts();
  }

  /** The tree and the cloud with the counts in hand: the facets', or the catalog's before them. */
  private showCounts(): void {
    this.scope.categories = categoryOptionsOf(this.categoryRows, this.scope.facets);
    this.scope.tags = tagOptionsOf(this.tagRows, this.scope.facets, this.where.tags);
  }

  /** The chosen tags, marked in the cloud (a new list only if it changed). */
  private markTags(selected: readonly string[]): void {
    const tags = this.scope.tags;
    if (tags.every((t) => t.selected === selected.includes(t.tag))) return;
    this.scope.tags = tags.map((t) => ({ ...t, selected: selected.includes(t.tag) }));
  }
}
