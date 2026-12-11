/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /cash-registers` on the server: the unit's cash registers (the user's first unit, if none is given), for the last 30 days or
 * for the date.
 */
import { CashRegisterQuery } from 'petshop-shared-api';
import { CashRegisterCriteria } from 'petshop-backend-domain';
import type { ResourceDeps } from '../../rest/resource';
import type { ServerSession } from '../../rest/server-session';
import { assertUnit, queryDate, queryId } from '../../rest/params';
import { addDays } from 'petshop-backend-domain/util/dates';
import { cashRow } from './cash_mapping';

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
    const criteria = new CashRegisterCriteria().unitId().eq(unitId);
    if (date) criteria.date().eq(date);
    else criteria.date().ge(since);
    const registers = (await repo.cashRegisters.list(criteria)).sort((a, b) => b.date.localeCompare(a.date));
    const rows = [];
    for (const r of registers) rows.push(await cashRow(caller, r));
    return this.outcome({ registers: rows });
  }
}
