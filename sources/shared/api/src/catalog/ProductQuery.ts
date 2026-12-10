/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * `GET /produtos` — uma página de produtos, com filtros (busca, categoria com as descendentes, tags, faixa de
 * preço, situação do estoque, ativo, fornecedor) e o estoque de uma unidade (ou somado).
 *
 *   const { page } = await new ProductQuery().search('ração').unit(1).size(50).run(session);
 */
import { RestAction } from '../rest_action';
import type { Page, PageSize, RestOutcome, RestReply, RestResponse, RestRoute, SortTerm } from '../rest_types';
import { CatalogErrors, type ProductRow, type StockFilter } from './catalog_types';

/** Uma página de produtos. */
export class ProductQuery extends RestAction<ProductQuery.Outcome> {
  static override readonly route: RestRoute = { method: 'GET', path: '/produtos' };

  /** Busca (sem acento e sem caixa) no nome, SKU, EAN e categoria. */
  search(search: string | undefined): this {
    this.queryParams['q'] = search || undefined;
    return this;
  }

  /** Só a categoria e as descendentes. */
  category(category: number | undefined): this {
    this.queryParams['categoria'] = category;
    return this;
  }

  /** Só os produtos com todas as tags. */
  tags(tags: readonly string[]): this {
    this.queryParams['tags'] = tags.length ? tags.join(',') : undefined;
    return this;
  }

  /** Faixa de preço, em reais. */
  price(min: number, max: number): this {
    this.queryParams['preco'] = `${min}..${max}`;
    return this;
  }

  /** Situação do estoque (`alerta` = baixo ou zerado). */
  stock(stock: StockFilter | undefined): this {
    this.queryParams['estoque'] = stock;
    return this;
  }

  /** Só ativos (`true`), só inativos (`false`) ou todos. */
  active(active: boolean | undefined): this {
    this.queryParams['ativo'] = active === undefined ? undefined : active ? 1 : 0;
    return this;
  }

  /** Unidade do estoque mostrado; sem ela, somado nas unidades. */
  unit(unit: number | undefined): this {
    this.queryParams['unidade'] = unit;
    return this;
  }

  /** Só os produtos deste fornecedor. */
  supplier(supplier: number | undefined): this {
    this.queryParams['fornecedor'] = supplier;
    return this;
  }

  /** Página, a partir de 0. */
  page(page: number): this {
    this.queryParams['page'] = page;
    return this;
  }
  /** Linhas por página (25, 50 ou 100). */
  size(size: PageSize): this {
    this.queryParams['size'] = size;
    return this;
  }
  /** Ordem (`id`, `sku`, `name`, `categoryName`, `price`, `cost`, `stock`, `supplierName`, `active`); vazia = a padrão. */
  sort(terms: readonly SortTerm[]): this {
    this.queryParams['sort'] = terms.length ? terms.map((t) => `${t.field}:${t.desc ? 'desc' : 'asc'}`).join(',') : undefined;
    return this;
  }

  protected override decode(reply: RestReply): ProductQuery.Outcome {
    return this.decoded(reply, { page: reply.body as Page<ProductRow> });
  }

  override encode(outcome: ProductQuery.Outcome): RestResponse {
    return { status: outcome.status, body: outcome.page };
  }
}

export namespace ProductQuery {
  export interface Outcome extends RestOutcome {
    page: Page<ProductRow>;
  }

  export const Errors = {
    /** Faixa de preço malformada. */
    PriceRange: CatalogErrors.PriceRange,
  } as const;
}
