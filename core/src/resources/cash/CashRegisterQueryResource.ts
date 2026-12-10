/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * `GET /caixas` no servidor: os caixas da unidade (a primeira do usuário, se não vier), dos últimos 30 dias ou da
 * data.
 */
import { CashRegisterQuery } from 'petshop-api';
import { CashRegisterCriteria } from '../../data/criteria';
import type { ResourceDeps } from '../../rest/resource';
import type { ServerSession } from '../../rest/server-session';
import { assertUnit, queryDate, queryId } from '../../route';
import { addDays } from '../../util/dates';
import { queryContext } from '../sales/sale_mapping';
import { cashRow } from './cash_mapping';

export class CashRegisterQueryResource extends CashRegisterQuery {
  constructor(private readonly deps: ResourceDeps) {
    super();
  }

  override async run(session: ServerSession): Promise<CashRegisterQuery.Outcome> {
    const caller = { data: this.deps.data, user: session.currentUser };
    const { data, user } = caller;
    const ctx = queryContext(this.queryParams);
    const unitId = queryId(ctx, 'unidade') ?? user.unitIds[0]!;
    await assertUnit(caller, unitId);
    const date = queryDate(ctx, 'data');
    const since = addDays(data.context.now().slice(0, 10), -30);
    const criteria = new CashRegisterCriteria().unitId().eq(unitId);
    if (date) criteria.date().eq(date);
    else criteria.date().ge(since);
    const registers = (await data.cashRegisters.list(criteria)).sort((a, b) => b.date.localeCompare(a.date));
    const rows = [];
    for (const r of registers) rows.push(await cashRow(caller, r));
    return this.outcome({ registers: rows });
  }
}
