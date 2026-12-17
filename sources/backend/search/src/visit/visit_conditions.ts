/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import type { VisitCriteria } from 'petshop-backend-domain';
import { EsCriterionTranslator as T, type DocQuery, type EsQuery } from 'wdc-persistence-elastic';
import type { VisitDocument } from './visit_document';

/** The visits' criteria → a query over the documents, as `VisitRepositoryImpl` reads them. */
export class VisitConditions {
  constructor(readonly documents: DocQuery<VisitDocument>) {}

  apply(criteria: VisitCriteria | null | undefined): EsQuery | null {
    if (criteria == null) return null;
    const f = (name: keyof VisitDocument & string) => this.documents.field(name);
    return T.and([
      T.translate(f('id'), criteria.visitId()),
      T.translate(f('unitId'), criteria.unitId()),
      T.translate(f('petId'), criteria.petId()),
      T.translate(f('professionalId'), criteria.professionalId()),
      T.translate(f('status'), criteria.status()),
      T.translate(f('start'), criteria.start()),
      T.anyOf(criteria.anyOf() as VisitCriteria[], (group) => this.apply(group)),
    ]);
  }
}
