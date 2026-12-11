/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Presenter do conceito `/store/products`: dono dos filtros da lista (que a ficha e as categorias
 * levam junto, para que voltar caia na lista filtrada) e das tabelas de apoio do catálogo
 * (categorias, tags, fornecedores), lidas uma vez enquanto a área vive. Não desenha.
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
  /** Search. */
  search: string | undefined;
  /** Categoria (e as descendentes). */
  category: number | undefined;
  /** Tags (todas). */
  tags: string[];
  /** Faixa de preço, em reais. */
  price: NumberRange | undefined;
  /** Situação do estoque. */
  stock: StockFilter | undefined;
  /** Página, a partir de 1. */
  page: number;
  /** Por página. */
  size: PageSize;
  /** Order. */
  sort: SortTerm[];
}

/** O estado de partida (sem filtros). */
export const NO_FILTERS: ProductsWhere = {
  search: undefined,
  category: undefined,
  tags: [],
  price: undefined,
  stock: undefined,
  page: 1,
  size: PAGE_SIZES[0],
  sort: [],
};

/** Conceito produtos: guarda, checa a seção e leva à lista quando é o fim do caminho. */
export class ProductsPresenter extends CubePresenter<RootPresenter, ProductsScope> {
  // In a Scope.property: a failed flip gives the value back (rule 18).
  private readonly at = Scope.property<ProductsWhere>(this.scope, NO_FILTERS);

  // Tabelas de apoio: valem enquanto a área vive; quem as muda (categorias) chama `forget`.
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

  /** As categorias (lidas uma vez; uma falha não fica guardada). */
  categories(): Promise<CategoryRow[]> {
    return (this.#categories ??= this.#remember(
      new CategoryQuery().run(apiSession()).then((o) => o.categories),
      () => (this.#categories = undefined),
    ));
  }

  /** As tags em uso. */
  tags(): Promise<TagRow[]> {
    return (this.#tags ??= this.#remember(
      new TagQuery().run(apiSession()).then((o) => o.tags),
      () => (this.#tags = undefined),
    ));
  }

  /** Os fornecedores, para escolha. */
  suppliers(): Promise<SupplierOption[]> {
    return (this.#suppliers ??= this.#remember(supplierOptions(), () => (this.#suppliers = undefined)));
  }

  /** Esquece as tabelas de apoio (quem gravou categorias, produtos ou importou chama). */
  forget(): void {
    this.#categories = undefined;
    this.#tags = undefined;
  }

  #remember<T>(answer: Promise<T>, drop: () => void): Promise<T> {
    answer.catch(drop);
    return answer;
  }
}

/** Os fornecedores, para escolha (até 100, por nome). */
async function supplierOptions(): Promise<SupplierOption[]> {
  const { page } = await new SupplierQuery()
    .size(100)
    .sort([{ field: 'name', desc: false }])
    .run(apiSession());
  return page.items.map((item) => ({ id: item.id, name: item.name }));
}
