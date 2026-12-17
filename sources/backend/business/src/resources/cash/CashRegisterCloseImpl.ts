/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `POST /cash-registers/:id/closing` on the server: saves the counted amount and the difference from the expected one. With draft
 * sales on the day, it only closes with `force` (otherwise, 409 `draft_sales`, `cash.drafts_pending`).
 */
import { CashRegisterClose } from 'petshop-shared-api';
import { SaleCriteria, type CashRegister } from 'petshop-backend-domain';
import { ProjectionValues } from 'wdc-persistence-domain';
import { fail } from '../../rest/resource';
import { ApiImpl } from '../../rest/api-impl';
import type { ServerSession } from '../../rest/server-session';
import { addDays } from 'petshop-backend-domain/util/dates';
import { int, received } from '../../validate';
import { cashRowById, cashRowOf, findRegister } from './cash_mapping';

/** What closing writes. */
const CLOSING: CashRegister = { closing: ProjectionValues.INSTANCE.i32, difference: ProjectionValues.INSTANCE.i32 };

export class CashRegisterCloseImpl extends ApiImpl<CashRegisterClose> {
  constructor() {
    super(CashRegisterClose);
  }

  async execute(action: CashRegisterClose, session: ServerSession): Promise<CashRegisterClose.Outcome> {
    const caller = { repo: session.repo, user: session.currentUser };
    const { repo } = caller;
    const { Errors } = CashRegisterClose;
    const bean = await findRegister(caller, action.id);
    const register = cashRowOf(bean);
    if (register.closing !== null) throw fail(Errors.AlreadyClosed, 'sales.registerAlreadyClosed');
    const body = received(action.fields);
    const counted = int(body, 'counted', { label: 'countedAmount', min: 0, max: 100_000_000 });
    // prettier-ignore
    const drafts = await repo.sales.count(new SaleCriteria()
      .unitId().eq(register.unitId)
      .status().eq('draft')
      .at().ge(register.date)
      .at().lt(addDays(register.date, 1)));

    // its own code: the client asks for confirmation ("force") based on it, without reading the text, which comes in the requester's language
    if (drafts && body['force'] !== true) throw fail(Errors.DraftSales, 'sales.draftsPending', { count: drafts });
    await repo.cashRegisters.update({ id: register.id, closing: counted, difference: counted - register.expected }, bean, CLOSING);
    return action.outcome({ register: await cashRowById(caller, register.id) });
  }
}
