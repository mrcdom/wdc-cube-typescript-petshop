/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 */
import type { CustomerSituation } from 'petshop-shared-api';
import { Criterion } from 'wdc-framework-domain';

/**
 * A situação do tutor (`active`, `inactive`, `debtor`) no dia de referência dos critérios (`CustomerCriteria.on`):
 * devedor se o saldo é negativo; senão ativo se a última atividade (atendimento não cancelado de um pet dele ou venda
 * paga, até o dia) ou o cadastro tem no máximo `INACTIVE_AFTER_DAYS` dias; senão inativo (`situationFrom`). Os
 * backends a calculam na consulta (o SQL numa expressão; a memória com a última atividade guardada por versão).
 */
export class SituationCriterion<C> extends Criterion<C, CustomerSituation> {
  readonly #dayOf: () => string | undefined;

  constructor(owner: C, name: string, dayOf: () => string | undefined) {
    super(owner, name);
    this.#dayOf = dayOf;
  }

  /** O dia de referência (`AAAA-MM-DD`). */
  day(): string {
    return customerSituationDay(this.#dayOf());
  }
}

/** O dia de referência da situação, obrigatório para filtrar ou ordenar por ela. */
export function customerSituationDay(day: string | undefined): string {
  if (!day) throw new Error('customers: situação sem o dia de referência (CustomerCriteria.on)');
  return day;
}
