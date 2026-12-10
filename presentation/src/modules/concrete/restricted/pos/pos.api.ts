/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * O que o PDV consulta do catálogo: produtos ativos (com o estoque da unidade) e os serviços. Só a
 * leitura de que o caixa precisa; o cadastro é de produtos e de serviços.
 */
import type { Page, ProductRow, Service } from 'petshop-contract';
import { HttpClient } from '../../../../infra/index';

/** Produto encontrado na busca do PDV (o que o PDV lê da linha de produto). */
export type PosProductHit = Pick<ProductRow, 'id' | 'name' | 'sku' | 'ean' | 'price' | 'stock' | 'active' | 'categoryName'>;

/** Itens da busca por página. */
export const POS_SEARCH_SIZE = 25;

/** Acesso ao catálogo, pelo PDV. */
export class PosApi {
  /** A instância usada pelos presenters (os testes a espionam). */
  static readonly INSTANCE = new PosApi();

  readonly #http = HttpClient.INSTANCE;

  /** Produtos ativos que casam com o texto (nome, SKU, EAN, categoria), com o estoque da unidade. */
  async searchProducts(unitId: number, text: string): Promise<Page<PosProductHit>> {
    const params = new URLSearchParams({ unidade: String(unitId), q: text, ativo: '1', size: String(POS_SEARCH_SIZE) });
    return this.#http.request<Page<PosProductHit>>('GET', `/produtos?${params.toString()}`);
  }

  /** O catálogo de serviços. */
  async services(): Promise<Service[]> {
    return this.#http.request<Service[]>('GET', '/servicos');
  }
}
