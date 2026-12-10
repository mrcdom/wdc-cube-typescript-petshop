/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * `POST /fornecedores` no servidor. 201 com a linha do fornecedor.
 */
import { SupplierCreate } from 'petshop-shared-api';
import { objectBody, type ResourceDeps } from '../../rest/resource';
import type { ServerSession } from '../../rest/server-session';
import { readSupplier, supplierRow } from './supplier_mapping';

export class SupplierCreateResource extends SupplierCreate {
  constructor(private readonly deps: ResourceDeps) {
    super();
  }

  override async run(_session: ServerSession): Promise<SupplierCreate.Outcome> {
    const fields = await readSupplier(this.deps, objectBody(this.body));
    return this.outcome({ supplier: await supplierRow(this.deps, await this.deps.data.suppliers.create(fields)) }, 201);
  }
}
