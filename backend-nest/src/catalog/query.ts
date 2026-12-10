/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * A consulta do pedido (`@Query()`, texto como veio) nos parâmetros da ação: as listas com muitos filtros (produtos,
 * estoque, fornecedores) passam a consulta inteira, e o Resource a lê e valida como no worker.
 */
import type { Resource } from 'petshop-core';

/** Preenche `queryParams` com a consulta do Express (texto; nome repetido = lista). */
export function withQuery<R extends Resource>(resource: R, query: Record<string, unknown>): R {
  for (const [name, value] of Object.entries(query)) {
    if (typeof value === 'string') resource.queryParams[name] = value;
    else if (Array.isArray(value)) resource.queryParams[name] = value.map(String);
  }
  return resource;
}
