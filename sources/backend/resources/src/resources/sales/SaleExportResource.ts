/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * `GET /vendas/exportacao` no servidor: todas as linhas da consulta, ordenadas, até o teto.
 */
import { SaleExport } from 'petshop-shared-api';
import { readSortParam, sortBy } from '../../query';
import { queryText } from '../../rest/params';
import type { ResourceDeps } from '../../rest/resource';
import type { ServerSession } from '../../rest/server-session';
import { filteredSales, SALE_EXPORT_LIMIT, SALE_SORT } from './sale_mapping';

export class SaleExportResource extends SaleExport {
  constructor(private readonly deps: ResourceDeps) {
    super();
  }

  override async run(session: ServerSession): Promise<SaleExport.Outcome> {
    const caller = { data: this.deps.data, user: session.currentUser };
    const ctx = this.queryParams;
    const { rows, sum } = await filteredSales(caller, ctx);
    const terms = readSortParam(queryText(ctx, 'sort') ?? null, Object.keys(SALE_SORT));
    const sorted = sortBy(rows, terms.length ? terms : [{ field: 'at', desc: true }], SALE_SORT);
    return this.outcome({ rows: { items: sorted.slice(0, SALE_EXPORT_LIMIT), total: sorted.length, sum } });
  }
}
