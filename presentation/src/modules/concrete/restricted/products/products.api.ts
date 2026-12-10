/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Recursos do catálogo: produtos, categorias, tags, importação de planilha e o andamento das tarefas.
 * O vocabulário é desta área; quem mais usa produto (PDV, pedido de compra, estoque) importa daqui.
 */
import { writeSort, type Category, type NumberRange, type Page, type SortTerm } from '../../../../domain/index';
import type { TaskStarted } from 'petshop-contract';
import { apiSession, HttpClient } from '../../../../infra/index';
import { TaskGet } from 'petshop-api';
import type {
  CategoryRow,
  ProductDetail,
  ProductDraft,
  ProductRow,
  SupplierOption,
  TagRow,
  TaskStatus,
} from './products.types';

/** Consulta da lista de produtos. */
export interface ProductQuery {
  search?: string | undefined;
  category?: number | undefined;
  tags?: readonly string[];
  /** Faixa de preço em reais. */
  price?: NumberRange | undefined;
  /** `ok`, `baixo`, `zerado` ou `alerta` (baixo ou zerado). */
  stock?: string | undefined;
  /** Só ativos (`true`), só inativos (`false`) ou todos. */
  active?: boolean | undefined;
  /** Página a partir de 0. */
  page: number;
  size: number;
  sort?: readonly SortTerm[];
  /** Unidade do estoque mostrado; sem ela, somado nas unidades. */
  unitId?: number | undefined;
  /** Só os produtos deste fornecedor. */
  supplierId?: number | undefined;
}

/** Monta a consulta `?a=1&b=2` sem os vazios. */
export function queryString(params: Record<string, string | number | undefined>): string {
  const search = new URLSearchParams();
  for (const [name, value] of Object.entries(params)) {
    if (value !== undefined && value !== '') search.set(name, String(value));
  }
  const text = search.toString();
  return text ? `?${text}` : '';
}

/** Acesso aos recursos do catálogo. */
export class ProductsApi {
  /** A instância usada pelos presenters (os testes a espionam). */
  static readonly INSTANCE = new ProductsApi();

  readonly #http = HttpClient.INSTANCE;

  /** Uma página de produtos. */
  list(query: ProductQuery): Promise<Page<ProductRow>> {
    const qs = queryString({
      q: query.search,
      categoria: query.category,
      tags: query.tags?.length ? query.tags.join(',') : undefined,
      preco: query.price ? `${query.price.min}..${query.price.max}` : undefined,
      estoque: query.stock,
      ativo: query.active === undefined ? undefined : query.active ? 1 : 0,
      page: query.page,
      size: query.size,
      sort: query.sort ? writeSort(query.sort) : undefined,
      unidade: query.unitId,
      fornecedor: query.supplierId,
    });
    return this.#http.request('GET', `/produtos${qs}`);
  }

  /** A ficha de um produto (com o estoque de cada unidade). */
  get(id: number): Promise<ProductDetail> {
    return this.#http.request('GET', `/produtos/${id}`);
  }

  /** Inclui um produto. */
  create(draft: ProductDraft): Promise<ProductRow> {
    return this.#http.request('POST', '/produtos', draft);
  }

  /** Altera um produto. */
  update(id: number, draft: Partial<ProductDraft>): Promise<ProductRow> {
    return this.#http.request('PUT', `/produtos/${id}`, draft);
  }

  /** Exclui um produto; com vendas, o servidor só o desativa (`deactivated`). */
  async remove(id: number): Promise<{ deactivated: boolean }> {
    const answer = await this.#http.request<{ deactivated?: boolean } | undefined>('DELETE', `/produtos/${id}`);
    return { deactivated: !!answer?.deactivated };
  }

  /** As categorias, com a contagem de produtos. */
  categories(): Promise<CategoryRow[]> {
    return this.#http.request('GET', '/categorias');
  }

  /** Grava o modelo de categorias inteiro. */
  saveCategories(categories: readonly Category[]): Promise<Category[]> {
    return this.#http.request('PUT', '/categorias', categories);
  }

  /** As tags em uso, da mais usada à menos usada. */
  tags(): Promise<TagRow[]> {
    return this.#http.request('GET', '/tags');
  }

  /** Os fornecedores, para escolha (até 100, por nome). */
  async suppliers(): Promise<SupplierOption[]> {
    const page = await this.#http.request<Page<SupplierOption>>('GET', '/fornecedores?size=100&sort=name:asc');
    return page.items.map((item) => ({ id: item.id, name: item.name }));
  }

  /** Envia a planilha CSV; a importação continua numa tarefa do servidor. */
  async importCsv(name: string, content: Blob): Promise<number> {
    const form = new FormData();
    form.append('file', content, name);
    const answer = await this.#http.upload<TaskStarted>('/produtos/importar', form);
    return answer.taskId;
  }

  /** O andamento de uma tarefa. */
  async task<T>(id: number): Promise<TaskStatus<T>> {
    return (await new TaskGet<T>().id(id).run(apiSession())).task;
  }

  /** Endereço completo de uma imagem da API (`img/produto/1.svg`). */
  imageUrl(path: string): string {
    return `${this.#http.baseUrl}/${path}`;
  }
}
