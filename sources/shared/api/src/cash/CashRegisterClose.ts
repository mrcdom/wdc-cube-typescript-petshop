/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `POST /cash-registers/:id/closing` — closes the cash register with the counted amount. With draft sales on the day, answers 409
 * `draft_sales` (`CashRegisterClose.Errors.DraftSales`) unless `force` is sent. Returns the register.
 *
 *   const { register } = await new CashRegisterClose().id(3).counted(45_000).force(true).run(session);
 */
import { RestAction } from '../rest_action';
import type { RestOutcome, RestProfiles, RestReply, RestResponse, RestRoute } from '../rest_types';
import type { Profile } from '../session/session_types';
import { CashErrors, type CashSummary } from './cash_types';

/** Closes the cash register with the counted amount. */
export class CashRegisterClose extends RestAction<CashRegisterClose.Outcome> {
  static override readonly route: RestRoute = { method: 'POST', path: '/cash-registers/:id/closing' };
  static override readonly profiles: RestProfiles = ['manager', 'cashier'] satisfies Profile[];

  /** The cash register. */
  id(id: number): this {
    this.pathParams['id'] = id;
    return this;
  }

  /** The cash counted in the drawer, in cents. */
  counted(counted: number): this {
    return this.bodyField('counted', counted);
  }

  /** Closes even with draft sales on the day. */
  force(force: boolean): this {
    return this.bodyField('force', force);
  }

  /** The whole body; replaces the body. */
  fields(fields: CashRegisterClose.Fields): this {
    this.body = fields;
    return this;
  }

  protected override decode(reply: RestReply): CashRegisterClose.Outcome {
    return this.decoded(reply, { register: reply.body as CashSummary });
  }

  override encode(outcome: CashRegisterClose.Outcome): RestResponse {
    return { status: outcome.status, body: outcome.register };
  }
}

export namespace CashRegisterClose {
  /** The request body. */
  export interface Fields {
    counted: number;
    force?: boolean | undefined;
  }

  export interface Outcome extends RestOutcome {
    /** The cash register, with the totals. */
    register: CashSummary;
  }

  export const Errors = {
    NotFound: CashErrors.NotFound,
    AlreadyClosed: CashErrors.AlreadyClosed,
    DraftSales: CashErrors.DraftSales,
    Invalid: CashErrors.Invalid,
  } as const;
}
