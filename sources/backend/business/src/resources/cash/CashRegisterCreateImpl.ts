/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `POST /cash-registers` on the server: opens today's cash register (one per unit and day).
 */
import { CashRegisterCreate } from 'petshop-shared-api';
import { CashRegister, CashRegisterCriteria } from 'petshop-backend-domain';
import { fail } from '../../rest/resource';
import { ApiImpl } from '../../rest/api-impl';
import type { ServerSession } from '../../rest/server-session';
import { assertUnit } from '../../rest/params';
import { int, received } from '../../validate';
import { cashRowById } from './cash_mapping';

export class CashRegisterCreateImpl extends ApiImpl<CashRegisterCreate> {
  constructor() {
    super(CashRegisterCreate);
  }

  async execute(action: CashRegisterCreate, session: ServerSession): Promise<CashRegisterCreate.Outcome> {
    const caller = { repo: session.repo, user: session.currentUser };
    const { repo } = caller;
    const body = received(action.fields);
    const unitId = int(body, 'unitId', { label: 'unit' });
    await assertUnit(caller, unitId);
    const date = repo.context.now().slice(0, 10);
    // prettier-ignore
    const open = await repo.cashRegisters.count(new CashRegisterCriteria()
      .unitId().eq(unitId)
      .date().eq(date));
    if (open > 0) throw fail(CashRegisterCreate.Errors.AlreadyOpen, 'sales.registerAlreadyOpen');

    const opening = int(body, 'opening', { label: 'opening', min: 0, max: 10_000_000 });
    const register = new CashRegister();
    register.unit = { id: unitId };
    register.date = date;
    register.opening = opening;
    register.movements = [];
    await repo.cashRegisters.insert(register);
    return action.outcome({ register: await cashRowById(caller, register.id!) }, 201);
  }
}
