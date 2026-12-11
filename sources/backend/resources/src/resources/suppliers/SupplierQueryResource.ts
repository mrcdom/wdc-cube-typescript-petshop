/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /suppliers` on the server: search in name, CNPJ and contacts; rows with the counts (one query: the row
 * projection); order and page.
 */
import { SupplierQuery, type SupplierRow } from 'petshop-shared-api';
import { fetchAll, SupplierCriteria } from 'petshop-backend-domain';
import { textFilter, type Sortable } from '../../query';
import type { ResourceDeps } from '../../rest/resource';
import type { ServerSession } from '../../rest/server-session';
import { supplierRowOf, supplierRowProjection } from '../shared-data';
import { queryPage, queryText } from '../../rest/params';

const SUPPLIER_SORT: Sortable<SupplierRow> = {
  id: (r) => r.id,
  name: (r) => r.name,
  cnpj: (r) => r.cnpj,
  leadDays: (r) => r.leadDays,
  productCount: (r) => r.productCount,
  openOrders: (r) => r.openOrders,
};

export class SupplierQueryResource extends SupplierQuery {
  constructor(private readonly deps: ResourceDeps) {
    super();
  }

  override async run(_session: ServerSession): Promise<SupplierQuery.Outcome> {
    const search = textFilter<SupplierRow>(queryText(this.queryParams, 'q'), (s) => `${s.name} ${s.cnpj} ${s.contacts.map((c) => c.name).join(' ')}`);
    // prettier-ignore
    const suppliers = await fetchAll(this.deps.repo.suppliers, new SupplierCriteria()
      .withProjection(supplierRowProjection()));

    const rows = suppliers.map(supplierRowOf).filter((s) => !search || search(s));
    return this.outcome({ page: queryPage(this.queryParams, rows, SUPPLIER_SORT, [{ field: 'name', desc: false }]) });
  }
}
