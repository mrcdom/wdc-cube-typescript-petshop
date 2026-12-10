/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Paginação e ordenação, comuns a todas as listas do servidor.
 */

/** Linhas por página aceitas pela API (a primeira é o padrão). */
export const PAGE_SIZES = [25, 50, 100] as const;

/** Linhas por página. */
export type PageSize = (typeof PAGE_SIZES)[number];

/** Um termo de ordenação. */
export interface SortTerm {
  /** Campo (nome do recurso na API). */
  field: string;
  /** Decrescente. */
  desc: boolean;
}

/** Resposta paginada da API: `page` a partir de 0. */
export interface Page<T> {
  /** Itens da página. */
  items: T[];
  /** Total de itens que atendem aos filtros. */
  total: number;
  /** Página, a partir de 0. */
  page: number;
  /** Itens por página. */
  size: number;
}

/** Quantidade de páginas para o total e o tamanho (mínimo 1). */
export function pageCount(total: number, size: number): number {
  return Math.max(1, Math.ceil(total / Math.max(1, size)));
}
