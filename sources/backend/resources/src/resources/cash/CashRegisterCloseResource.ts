/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * `POST /cash-registers/:id/closing` no servidor: grava o valor contado e a diferença para o esperado. Com vendas em
 * rascunho no dia, só fecha com `force` (senão, 409 `vendas_em_rascunho`, `cash.drafts_pending`).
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
    const caller = { data: this.deps.data, user: session.currentUser };
    const { data } = caller;
    const { Errors } = CashRegisterClose;
    const register = await findRegister(caller, pathId(this.pathParams['id']));
    if (register.closing !== null) throw fail(Errors.AlreadyClosed, 'sales.registerAlreadyClosed');
    const body = objectBody(this.body);
    const counted = int(body, 'counted', { label: 'Valor contado', min: 0, max: 100_000_000 });
    const drafts = await data.sales.count(
      new SaleCriteria().unitId().eq(register.unitId).status().eq('draft').at().ge(register.date).at().lt(addDays(register.date, 1)),
    );
    // código próprio: o cliente pede a confirmação ("force") por ele, sem ler o texto, que vem no idioma de quem pede
    if (drafts && body['force'] !== true) throw fail(Errors.DraftSales, 'sales.draftsPending', { count: drafts });
    const expected = (await cashRow(caller, register)).expected;
    const saved = await data.cashRegisters.save({ ...register, closing: counted, difference: counted - expected });
    return this.outcome({ register: await cashRow(caller, saved) });
  }
}
