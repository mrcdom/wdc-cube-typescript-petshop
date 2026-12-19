/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The customers' criteria → conditions over a table instance (`CustomerRepositoryImpl.conditions`): the columns, the
 * situation on the criterion's reference day (`customer_situation_sql.ts`) and the words searched in the name, the
 * CPF, the e-mail and the phones.
 */
import type { CustomerCriteria } from 'petshop-backend-domain';
import { CriterionTranslator, exists, noCondition, selectOne, type Condition, type QueryContext } from 'wdc-persistence-sql';
import { containsFolded, foldedWords } from '../base/folded_words';
import { situationExpr } from './customer_situation_sql';
import type { EnCustomer } from './en_customer';
import { EN_CUSTOMER_PHONE } from './en_customer_phone';

/** The customers' criteria → conditions over a table instance. */
export class CustomerConditions {
  constructor(
    readonly t: EnCustomer,
    readonly ctx: QueryContext,
  ) {}

  apply(criteria: CustomerCriteria | null | undefined): Condition {
    if (criteria == null) return noCondition();
    const t = this.t;
    const situation = criteria.situation();
    return CriterionTranslator.and([
      CriterionTranslator.translate(t.ID, criteria.customerId()),
      CriterionTranslator.translate(t.UNIT_ID, criteria.unitId()),
      CriterionTranslator.translate(t.CPF, criteria.cpf()),
      CriterionTranslator.translate(t.NAME, criteria.name()),
      CriterionTranslator.translate(t.EMAIL, criteria.email()),
      CriterionTranslator.translate(t.REFERRED_BY, criteria.referredBy()),
      CriterionTranslator.translate(t.CREATED_AT, criteria.createdAt()),
      CriterionTranslator.translate(t.BALANCE, criteria.balance()),
      CriterionTranslator.translate(t.MARKETING, criteria.marketing()),
      // the situation on the criterion's reference day (an expression, not a column)
      situation.isSet() ? CriterionTranslator.translate(situationExpr(t, situation.day()), situation) : null,
      this.search(criteria),
      CriterionTranslator.anyOf(criteria.anyOf() as CustomerCriteria[], (group) => this.apply(group)),
    ]);
  }

  /** Each word in the name, the CPF, the e-mail or a phone (folded patterns: the trigram indexes of migration 5). */
  private search(criteria: CustomerCriteria): Condition | null {
    const t = this.t;
    return foldedWords(criteria.search(), (word) => {
      const p = EN_CUSTOMER_PHONE.as(this.ctx.alias('cph'));
      return [
        containsFolded(t.NAME, word),
        containsFolded(t.CPF, word),
        containsFolded(t.EMAIL, word),
        exists(selectOne().from(p).where(p.CUSTOMER_ID.eq(t.ID), containsFolded(p.PHONE, word))),
      ];
    });
  }
}
