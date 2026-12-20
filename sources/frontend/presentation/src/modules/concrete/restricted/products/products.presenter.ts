/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Presenter of the `/store/products` concept: owner of the list filters (which the record and the categories
 * carry along, so that going back lands on the filtered list) and of the catalog's support tables
 * (categories, tags, suppliers), read once while the area lives. Does not draw.
 */
import { CubePresenter, Scope, untracked, type FlipIntent } from 'wdc-cube';
import { PAGE_SIZES, type NumberRange, type PageSize, type SortTerm } from '../../../../domain/index';
import type { RootPresenter } from '../../../root.presenter';
import type { StockFilter } from './catalog-format';
import { CategoryQuery, SupplierQuery, TagQuery } from 'petshop-shared-api';
import { apiSession } from '../../../../infra/index';
import { ProductsKeys } from './products.key';
import { ProductsScope } from './products.scope';
import type { CategoryRow, SupplierOption, TagRow } from './products.types';
import { ProductListKeys } from './list/product-list.key';

/** What the concept holds (and publishes). */
export interface ProductsWhere {
  /** Search: every word in the name, SKU, EAN or category (Enter in the box). */
  search: string | undefined;
  /** Exact name, as it reads in the language (a name suggestion chosen). */
  name: string | undefined;
  /** Exact SKU (a SKU suggestion chosen). */
  sku: string | undefined;
  /** Category (and its descendants). */
  category: number | undefined;
  /** Tags (all of them). */
  tags: string[];
  /** Price range, in reais. */
  price: NumberRange | undefined;
  /** Stock status. */
  stock: StockFilter | undefined;
  /** Page, from 1. */
  page: number;
  /** Per page. */
  size: PageSize;
  /** Order. */
  sort: SortTerm[];
}

/** The starting state (no filters). */
export const NO_FILTERS: ProductsWhere = {
  search: undefined,
  name: undefined,
  sku: undefined,
  category: undefined,
  tags: [],
  price: undefined,
  stock: undefined,
  page: 1,
  size: PAGE_SIZES[0],
  sort: [],
};

/** Products concept: guards, checks the section and leads to the list when it is the end of the path. */
export class ProductsPresenter extends CubePresenter<RootPresenter, ProductsScope> {
  // In a Scope.property: a failed flip gives the value back (rule 18).
  private readonly at = Scope.property<ProductsWhere>(this.scope, NO_FILTERS);

  // Support tables: valid while the area lives; whoever changes them (categories) calls `forget`.
  #categories: Promise<CategoryRow[]> | undefined;
  #tags: Promise<TagRow[]> | undefined;
  #suppliers: Promise<SupplierOption[]> | undefined;

  constructor(app: RootPresenter) {
    super(
      app,
      untracked(() => new ProductsScope()),
    );
  }

  override async applyParameters(intent: FlipIntent, _initialization: boolean, last: boolean): Promise<boolean> {
    const keys = new ProductsKeys(this.app, intent);
    if (!(await keys.owner?.allowEntry('products', intent))) return false;
    keys.concept = this;
    this.at({
      search: keys.search,
      name: keys.name,
      sku: keys.sku,
      category: keys.category,
      tags: keys.tags,
      price: keys.price,
      stock: keys.stock,
      page: keys.page,
      size: keys.size,
      sort: keys.sort,
    });
    if (last) {
      // stopping at the concept is not a state: goes to the default composition, with the intent in transit
      await this.app.flipToIntent(intent.redirect(ProductListKeys.place));
      return false;
    }
    return true;
  }

  override publishParameters(intent: FlipIntent): void {
    const keys = new ProductsKeys(this.app, intent);
    const at = this.at();
    keys.search = at.search;
    keys.name = at.name;
    keys.sku = at.sku;
    keys.category = at.category;
    keys.tags = at.tags;
    keys.price = at.price;
    keys.stock = at.stock;
    keys.page = at.page;
    keys.size = at.size;
    keys.sort = at.sort;
  }

  /** What the concept holds now. */
  get where(): ProductsWhere {
    return this.at();
  }

  /** The list hands the state back to the owner before `updateHistory` (concept pattern). */
  moveTo(where: ProductsWhere): void {
    this.at(where);
  }

  /** The categories (read once; a failure is not kept). */
  categories(): Promise<CategoryRow[]> {
    return (this.#categories ??= this.#remember(
      new CategoryQuery().run(apiSession()).then((o) => o.categories),
      () => (this.#categories = undefined),
    ));
  }

  /** The tags in use. */
  tags(): Promise<TagRow[]> {
    return (this.#tags ??= this.#remember(
      new TagQuery().run(apiSession()).then((o) => o.tags),
      () => (this.#tags = undefined),
    ));
  }

  /** The suppliers, for choosing. */
  suppliers(): Promise<SupplierOption[]> {
    return (this.#suppliers ??= this.#remember(supplierOptions(), () => (this.#suppliers = undefined)));
  }

  /** Forgets the support tables (whoever saved categories or products, or imported, calls it). */
  forget(): void {
    this.#categories = undefined;
    this.#tags = undefined;
  }

  #remember<T>(answer: Promise<T>, drop: () => void): Promise<T> {
    answer.catch(drop);
    return answer;
  }
}

/** The suppliers, for choosing (up to 100, by name). */
async function supplierOptions(): Promise<SupplierOption[]> {
  const { page } = await new SupplierQuery({ size: 100, sort: [{ field: 'name', desc: false }] }).run(apiSession());
  return page.items.map((item) => ({ id: item.id, name: item.name }));
}
