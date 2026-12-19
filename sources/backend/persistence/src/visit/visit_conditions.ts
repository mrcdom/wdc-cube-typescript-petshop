/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The visits' criteria → conditions over a table instance (`VisitRepositoryImpl.conditions`, and the aggregates').
 */
import type { VisitCriteria } from 'petshop-backend-domain';
import { CriterionTranslator, noCondition, type Condition, type QueryContext } from 'wdc-persistence-sql';
import type { EnVisit } from './en_visit';

/** The visits' criteria → conditions over a table instance. */
export class VisitConditions {
  constructor(
    readonly t: EnVisit,
    readonly ctx: QueryContext,
  ) {}

  apply(criteria: VisitCriteria | null | undefined): Condition {
    if (criteria == null) return noCondition();
    const t = this.t;
    return CriterionTranslator.and([
      CriterionTranslator.translate(t.ID, criteria.visitId()),
      CriterionTranslator.translate(t.UNIT_ID, criteria.unitId()),
      CriterionTranslator.translate(t.PET_ID, criteria.petId()),
      CriterionTranslator.translate(t.PROFESSIONAL_ID, criteria.professionalId()),
      CriterionTranslator.translate(t.STATUS, criteria.status()),
      CriterionTranslator.translate(t.START, criteria.start()),
      CriterionTranslator.anyOf(criteria.anyOf() as VisitCriteria[], (group) => this.apply(group)),
    ]);
  }
}
