/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /cash-registers` on the server: the unit's cash registers (the user's first unit, if none is given), for the last 30 days or
 * for the date.
 */
import { CashRegisterQuery } from 'petshop-shared-api';
import { CashRegisterCriteria, CashRegisterOrderBy, fetchAll } from 'petshop-backend-domain';
import type { ResourceDeps } from '../../rest/resource';
import type { ServerSession } from '../../rest/server-session';
import { assertUnit, queryDate, queryId } from '../../rest/params';
import { addDays } from 'petshop-backend-domain/util/dates';
import { cashRowOf, cashRowProjection } from './cash_mapping';

export class CashRegisterQueryResource extends CashRegisterQuery {
  constructor(private readonly deps: ResourceDeps) {
    super();
  }

  override async run(session: ServerSession): Promise<CashRegisterQuery.Outcome> {
    const caller = { repo: this.deps.repo, user: session.currentUser };
    const { repo, user } = caller;
    const ctx = this.queryParams;
    const unitId = queryId(ctx, 'unit') ?? user.unitIds[0]!;
    await assertUnit(caller, unitId);
    const date = queryDate(ctx, 'date');
    const since = addDays(repo.context.now().slice(0, 10), -30);
    // the day asked for, otherwise the last 30 days; most recent day first, in one query (the row's projection)
    // prettier-ignore
    const registers = await fetchAll(repo.cashRegisters, new CashRegisterCriteria()
      .unitId().eq(unitId)
      .date().eq(date)
      .date().ge(date === undefined ? since : undefined)
      .withOrderBy(CashRegisterOrderBy.MOST_RECENT_FIRST)
      .withProjection(cashRowProjection()));

    return this.outcome({ registers: registers.map(cashRowOf) });
  }
}
