/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /suppliers` on the server: search in name, CNPJ and contacts (a repository criterion: `SupplierCriteria.search`);
 * rows with the counts (one query: the row projection); order and page.
 */
import { SUPPLIER_SORT_FIELDS, SupplierQuery, type SupplierRow } from 'petshop-shared-api';
import { fetchAll, SupplierCriteria } from 'petshop-backend-domain';
import { type SortableFields } from '../../query';
import type { ResourceDeps } from '../../rest/resource';
import type { ServerSession } from '../../rest/server-session';
import { supplierRowOf, supplierRowProjection } from '../shared-data';
import { listPage } from '../../rest/params';

const SUPPLIER_SORT: SortableFields<SupplierRow, typeof SUPPLIER_SORT_FIELDS> = {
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
    // prettier-ignore
    const suppliers = await fetchAll(this.deps.repo.suppliers, new SupplierCriteria()
      .search().words(this.search)
      .withProjection(supplierRowProjection()));

    const rows = suppliers.map(supplierRowOf);
    return this.outcome({ page: listPage(this, rows, SUPPLIER_SORT, [{ field: 'name', desc: false }]) });
  }
}
