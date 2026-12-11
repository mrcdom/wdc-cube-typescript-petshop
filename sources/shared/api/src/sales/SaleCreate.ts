/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `POST /sales` — opens a draft (the POS cart) in one of the user's units. 201 with the sale.
 *
 *   const { sale } = await new SaleCreate({ fields: { unitId: 1, customerId: null } }).run(session);
 */
import { RestAction } from '../rest_action';
import { body } from '../rest_fields';
import { Reply } from '../rest_reply';
import { object } from '../codecs/index';
import type { RestOutcome, RestProfiles, RestRoute } from '../rest_types';
import type { Profile } from '../session/session_types';
import { SaleErrors, type SaleDetail } from './sale_types';

/** Opens a draft. */
export class SaleCreate extends RestAction<SaleCreate.Outcome, SaleCreate> {
  static override readonly route: RestRoute = { method: 'POST', path: '/sales' };
  static override readonly profiles: RestProfiles = ['manager', 'receptionist', 'cashier'] satisfies Profile[];
  static override readonly reply: Reply<SaleCreate.Outcome> = Reply.body('sale');

  // prettier-ignore
  /** The unit and the customer (`null`: no customer). */
  @body(object) fields!: SaleCreate.Fields;
}

export namespace SaleCreate {
  /** The request body. */
  export interface Fields {
    unitId: number;
    customerId?: number | null | undefined;
  }

  export interface Outcome extends RestOutcome {
    /** The sale, with the items. */
    sale: SaleDetail;
  }

  export const Errors = { CustomerMissing: SaleErrors.CustomerMissing, Invalid: SaleErrors.Invalid } as const;
}
