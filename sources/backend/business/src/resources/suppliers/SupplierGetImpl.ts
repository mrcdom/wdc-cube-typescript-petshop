/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /suppliers/:id` on the server: the row, in one query.
 */
import { SupplierGet } from 'petshop-shared-api';
import { ApiImpl } from '../../rest/api-impl';
import type { ServerSession } from '../../rest/server-session';
import { supplierRow } from './supplier_mapping';

export class SupplierGetImpl extends ApiImpl<SupplierGet> {
  constructor() {
    super(SupplierGet);
  }

  async execute(action: SupplierGet, session: ServerSession): Promise<SupplierGet.Outcome> {
    return action.outcome({ supplier: await supplierRow(session, action.id) });
  }
}
