/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * `GET /fornecedores` no servidor: busca no nome, CNPJ e contatos; linhas com as contagens; ordem e página.
 */
import { SupplierQuery, type Supplier, type SupplierRow } from 'petshop-shared-api';
import { SupplierCriteria } from 'petshop-backend-domain';
import { textFilter, type Sortable } from '../../query';
import type { ResourceDeps } from '../../rest/resource';
import type { ServerSession } from '../../rest/server-session';
import { supplierRow } from './supplier_mapping';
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
    const search = textFilter<Supplier>(queryText(this.queryParams, 'q'), (s) => `${s.name} ${s.cnpj} ${s.contacts.map((c) => c.name).join(' ')}`);
    const rows: SupplierRow[] = [];
    for (const s of await this.deps.data.suppliers.list(new SupplierCriteria())) if (!search || search(s)) rows.push(await supplierRow(this.deps, s));
    return this.outcome({ page: queryPage(this.queryParams, rows, SUPPLIER_SORT, [{ field: 'name', desc: false }]) });
  }
}
