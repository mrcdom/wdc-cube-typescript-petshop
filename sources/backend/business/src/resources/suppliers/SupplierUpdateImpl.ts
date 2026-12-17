/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `PUT /suppliers/:id` on the server: absent fields stay as they are.
 */
import { SupplierUpdate } from 'petshop-shared-api';
import { ApiImpl } from '../../rest/api-impl';
import type { ServerSession } from '../../rest/server-session';
import { supplierBeanOf, supplierRecordProjection } from '../shared-data';
import { findSupplier, readSupplier, supplierRow } from './supplier_mapping';

export class SupplierUpdateImpl extends ApiImpl<SupplierUpdate> {
  constructor() {
    super(SupplierUpdate);
  }

  async execute(action: SupplierUpdate, session: ServerSession): Promise<SupplierUpdate.Outcome> {
    const current = await findSupplier(session, action.id);
    const fields = await readSupplier(session, action.fields, current);
    await session.repo.suppliers.update(supplierBeanOf({ ...current, ...fields }), supplierBeanOf(current), supplierRecordProjection());
    return action.outcome({ supplier: await supplierRow(session, current.id) });
  }
}
