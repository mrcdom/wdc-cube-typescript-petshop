/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The pets' criteria → conditions over a table instance (`PetRepositoryImpl.conditions`): the columns and the words
 * searched in the pet's, its customer's, its breed's and its species' names.
 */
import type { PetCriteria } from 'petshop-backend-domain';
import { CriterionTranslator, exists, noCondition, selectOne, type Condition, type QueryContext } from 'wdc-persistence-sql';
import { containsFolded, foldedWords } from '../base/folded_words';
import { translated } from '../base/translated_columns';
import { EN_BREED } from '../breed/en_breed';
import { EN_CUSTOMER } from '../customer/en_customer';
import { EN_SPECIES } from '../species/en_species';
import type { EnPet } from './en_pet';

/** The pets' criteria → conditions over a table instance. */
export class PetConditions {
  constructor(
    readonly t: EnPet,
    readonly ctx: QueryContext,
  ) {}

  apply(criteria: PetCriteria | null | undefined): Condition {
    if (criteria == null) return noCondition();
    const t = this.t;
    return CriterionTranslator.and([
      CriterionTranslator.translate(t.ID, criteria.petId()),
      CriterionTranslator.translate(t.CUSTOMER_ID, criteria.customerId()),
      CriterionTranslator.translate(t.SPECIES_ID, criteria.speciesId()),
      CriterionTranslator.translate(t.BREED_ID, criteria.breedId()),
      CriterionTranslator.translate(t.NAME, criteria.name()),
      CriterionTranslator.translate(t.SIZE, criteria.size()),
      CriterionTranslator.translate(t.FATHER_ID, criteria.fatherId()),
      CriterionTranslator.translate(t.MOTHER_ID, criteria.motherId()),
      this.search(criteria),
      CriterionTranslator.anyOf(criteria.anyOf() as PetCriteria[], (group) => this.apply(group)),
    ]);
  }

  /**
   * Each word in the name, the customer's name, the breed's or the species' name (in the query's language), as folded
   * patterns (the trigram indexes of migration 5 on the pets' and the customers' names).
   */
  private search(criteria: PetCriteria): Condition | null {
    const { t, ctx } = this;
    return foldedWords(criteria.search(), (word) => {
      const c = EN_CUSTOMER.as(ctx.alias('scu'));
      const b = EN_BREED.as(ctx.alias('sbr'));
      const s = EN_SPECIES.as(ctx.alias('ssp'));
      const breedName = translated([b.NAME, b.NAME_PT, b.NAME_IT], ctx);
      const speciesName = translated([s.NAME, s.NAME_PT, s.NAME_IT], ctx);
      return [
        containsFolded(t.NAME, word),
        exists(selectOne().from(c).where(c.ID.eq(t.CUSTOMER_ID), containsFolded(c.NAME, word))),
        exists(selectOne().from(b).where(b.ID.eq(t.BREED_ID), containsFolded(breedName, word))),
        exists(selectOne().from(s).where(s.ID.eq(t.SPECIES_ID), containsFolded(speciesName, word))),
      ];
    });
  }
}
