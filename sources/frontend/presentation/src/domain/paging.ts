/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Paginação: conta de páginas (os tipos estão em `petshop-shared-api`).
 */

/** Quantidade de páginas para o total e o tamanho (mínimo 1). */
export function pageCount(total: number, size: number): number {
  return Math.max(1, Math.ceil(total / Math.max(1, size)));
}
