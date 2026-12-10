/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * O que o catálogo ainda lê fora das ações: o andamento das tarefas (`/tarefas/:id`) e o endereço das imagens
 * geradas (`img/produto/1.svg`), ambos do assunto `demo`, que ainda não foi convertido. Produtos, categorias, tags
 * e a importação já vão pelas ações de `petshop-api` (`ProductQuery`, `ProductGet`...).
 */
import { HttpClient } from '../../../../infra/index';
import type { TaskStatus } from './products.types';

/** Tarefas e imagens (até o assunto `demo` virar ações). */
export class ProductsApi {
  /** A instância usada pelos presenters (os testes a espionam). */
  static readonly INSTANCE = new ProductsApi();

  readonly #http = HttpClient.INSTANCE;

  /** O andamento de uma tarefa. */
  task<T>(id: number): Promise<TaskStatus<T>> {
    return this.#http.request('GET', `/tarefas/${id}`);
  }

  /** Endereço completo de uma imagem da API (`img/produto/1.svg`). */
  imageUrl(path: string): string {
    return `${this.#http.baseUrl}/${path}`;
  }
}
