/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * `PUT /fornecedores/:id` no servidor: os campos ausentes ficam como estão.
 */
import { SupplierUpdate } from 'petshop-shared-api';
import { objectBody, pathId, type ResourceDeps } from '../../rest/resource';
import type { ServerSession } from '../../rest/server-session';
import { findSupplier, readSupplier, supplierRow } from './supplier_mapping';

export class SupplierUpdateResource extends SupplierUpdate {
  constructor(private readonly deps: ResourceDeps) {
    super();
  }

  override async run(_session: ServerSession): Promise<SupplierUpdate.Outcome> {
    const current = await findSupplier(this.deps, pathId(this.pathParams['id']));
    const fields = await readSupplier(this.deps, objectBody(this.body), current);
    return this.outcome({ supplier: await supplierRow(this.deps, await this.deps.data.suppliers.save({ ...current, ...fields })) });
  }
}
