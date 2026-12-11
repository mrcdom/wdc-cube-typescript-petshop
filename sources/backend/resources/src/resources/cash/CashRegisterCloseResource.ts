/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `POST /cash-registers/:id/closing` on the server: saves the counted amount and the difference from the expected one. With draft
 * sales on the day, it only closes with `force` (otherwise, 409 `draft_sales`, `cash.drafts_pending`).
 */
import { CashRegisterClose } from 'petshop-shared-api';
import { SaleCriteria } from 'petshop-backend-domain';
import { fail, objectBody, pathId, type ResourceDeps } from '../../rest/resource';
import type { ServerSession } from '../../rest/server-session';
import { addDays } from 'petshop-backend-domain/util/dates';
import { int } from '../../validate';
import { cashRow, findRegister } from './cash_mapping';

export class CashRegisterCloseResource extends CashRegisterClose {
  constructor(private readonly deps: ResourceDeps) {
    super();
  }

  override async run(session: ServerSession): Promise<CashRegisterClose.Outcome> {
    const caller = { repo: this.deps.repo, user: session.currentUser };
    const { repo } = caller;
    const { Errors } = CashRegisterClose;
    const register = await findRegister(caller, pathId(this.pathParams['id']));
    if (register.closing !== null) throw fail(Errors.AlreadyClosed, 'sales.registerAlreadyClosed');
    const body = objectBody(this.body);
    const counted = int(body, 'counted', { label: 'countedAmount', min: 0, max: 100_000_000 });
    const drafts = await repo.sales.count(
      new SaleCriteria().unitId().eq(register.unitId).status().eq('draft').at().ge(register.date).at().lt(addDays(register.date, 1)),
    );
    // its own code: the client asks for confirmation ("force") based on it, without reading the text, which comes in the requester's language
    if (drafts && body['force'] !== true) throw fail(Errors.DraftSales, 'sales.draftsPending', { count: drafts });
    const expected = (await cashRow(caller, register)).expected;
    const saved = await repo.cashRegisters.save({ ...register, closing: counted, difference: counted - expected });
    return this.outcome({ register: await cashRow(caller, saved) });
  }
}
