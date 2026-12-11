/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /sales/export` on the server: all rows of the query, sorted, up to the cap.
 */
import { SaleExport } from 'petshop-shared-api';
import { sortBy } from '../../query';
import type { ResourceDeps } from '../../rest/resource';
import type { ServerSession } from '../../rest/server-session';
import { filteredSales, SALE_EXPORT_LIMIT, SALE_SORT } from './sale_mapping';

export class SaleExportResource extends SaleExport {
  constructor(private readonly deps: ResourceDeps) {
    super();
  }

  override async run(session: ServerSession): Promise<SaleExport.Outcome> {
    const caller = { repo: this.deps.repo, user: session.currentUser };
    const { rows, sum } = await filteredSales(caller, this);
    const terms = this.sort;
    const sorted = sortBy(rows, terms.length ? terms : [{ field: 'at', desc: true }], SALE_SORT);
    return this.outcome({ rows: { items: sorted.slice(0, SALE_EXPORT_LIMIT), total: sorted.length, sum } });
  }
}
