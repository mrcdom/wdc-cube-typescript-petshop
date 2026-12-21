/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Presenter of `/store/products/list`: the server's product grid in controlled mode. The filters,
 * the order and the page belong to the concept (the address); each change goes back to the concept, updates the
 * address and requests the page, with a request ticket (rule 6). Beside the page, the panel's counts (the facets of
 * the filters: page, size and order do not change them), with a ticket of their own; their failure leaves the grid as
 * it is (`ProductListPanel`, a collaborator that writes the panel's part of the scope). The search box is a dedicated
 * child (`ProductSearchBoxPresenter`, with the suggestions); what each gesture changes in the filters, and the queries
 * they ask for, are pure functions (`product-list-filters.ts`).
 */
import { t } from '../../../../../i18n/i18n';
import { CubePresenter, untracked, type FlipIntent } from 'wdc-cube';
import type { NumberRange, Page } from '../../../../../domain/index';
import type { RootPresenter } from '../../../../root.presenter';
import type { RestrictedPresenter } from '../../restricted.presenter';
import { gridQueryOf, type GridQuery, type StockFilter } from '../catalog-format';
import { apiSession } from '../../../../../infra/index';
import { ProductImageGet } from 'petshop-shared-api';
import { productQuery } from '../products.query';
import type { ProductsPresenter, ProductsWhere } from '../products.presenter';
import { productGridRow } from '../products-table';
import type { ProductRow } from '../products.types';
import { ProductCategoriesKeys } from '../categories/product-categories.key';
import { ProductDetailKeys } from '../detail/product-detail.key';
import { ProductImportKeys } from './import/product-import.key';
import { ProductListKeys } from './product-list.key';
import { ProductListScope } from './product-list.scope';
import {
  boxTextOf,
  bucketPick,
  filterRemoved,
  filtersCleared,
  gridChange,
  listSignature,
  pageFiltersOf,
  priceChange,
  tagsToggled,
  type WhereChange,
} from './product-list-filters';
import { ProductListPanel } from './product-list-panel';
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
  // the panel: the tree and the cloud with the facets' counts (a collaborator that writes its part of the scope)
  private readonly panel = new ProductListPanel(
    {
      deliver: (answer, apply, fail) => this.deliver(answer, apply, fail),
      unexpected: (message, caught) => this.app.unexpected(message, caught),
      selectedTags: () => this.where.tags,
    },
    this.scope,
  );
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
        onApply: async (applied) => this.go(applied),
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

    if (initialization) this.afterCommit(() => this.panel.loadLookups(this.concept));
    // the same query already in the grid (coming back from a dialog): nothing to fetch
    if (this.loadedFor !== this.signature()) this.afterCommit(() => this.reload());
    return true;
  }

  /** Whoever changed the catalog notifies (import): reloads the page and the support tables. */
  refresh(): void {
    this.concept?.forget();
    this.panel.forget();
    this.panel.loadLookups(this.concept);
    this.reload();
  }

  private get where(): ProductsWhere {
    return this.concept!.where;
  }

  /** The address state in the scope (what the view shows). */
  private show(where: ProductsWhere): void {
    const scope = this.scope;
    this.searchBox?.show(boxTextOf(where));
    scope.search = where.search;
    scope.name = where.name;
    scope.sku = where.sku;
    scope.category = where.category;
    scope.selectedTags = where.tags;
    scope.price = where.price;
    scope.stock = where.stock;
    scope.query = gridQueryOf(where.page, where.size, where.sort);
    this.panel.markTags(where.tags);
    const units = this.app.session?.units ?? [];
    scope.unitName = units.find((unit) => unit.id === this.shell?.unitId)?.name ?? '';
  }

  /** Changes the state (in the concept), redraws, updates the address and requests the page. */
  private go(change: WhereChange): void {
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
    this.go({ tags: tagsToggled(this.where.tags, tag) });
  }

  protected async onPriceRange(range: NumberRange | undefined): Promise<void> {
    const change = priceChange(range, this.where.price);
    if (change) this.go(change);
  }

  protected async onPriceBucket(index: number): Promise<void> {
    // the chosen bucket again: no price filter
    const pick = bucketPick(index, this.where.price);
    if (pick) await this.onPriceRange(pick.range);
  }

  protected async onStockFilter(stock: StockFilter | undefined): Promise<void> {
    if (stock === this.where.stock) return;
    this.go({ stock });
  }

  protected async onRemoveFilter(id: string): Promise<void> {
    const change = filterRemoved(id, this.where);
    if (change) this.go(change);
  }

  protected async onClearFilters(): Promise<void> {
    this.go(filtersCleared());
  }

  /** The grid request: the order and the size change to the first page; otherwise, the requested page counts. */
  protected async onQuery(query: GridQuery): Promise<void> {
    const change = gridChange(query, this.where);
    if (change) this.go(change);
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
    return listSignature(this.where, this.shell?.unitId);
  }

  /** Requests the page of the current query; the response arrives through the queue (`deliver`) and the newest wins. */
  private reload(): void {
    this.panel.reloadFacets(this.where, this.shell?.unitId);
    const where = this.where;
    const signature = this.signature();
    const token = ++this.pending;
    this.loadedFor = undefined; // until the response arrives, there is no valid list
    this.scope.loading = true;
    const answer = productQuery(pageFiltersOf(where, this.shell?.unitId))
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
        // the server takes a page beyond the last to the last: the address is corrected in place (no entry of its own)
        if (page.page + 1 !== where.page && page.total > 0) {
          const fixed = { ...this.where, page: page.page + 1 };
          this.concept!.moveTo(fixed);
          this.scope.query = gridQueryOf(fixed.page, fixed.size, fixed.sort);
          this.loadedFor = this.signature();
          this.updateHistory({ replace: true });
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
}
