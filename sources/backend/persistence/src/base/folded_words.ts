/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The text search of a list in the query: each word of a `WordsCriterion` anywhere in one of the entity's texts,
 * accents and case aside — a folded pattern (`containingFolded`: `wdc_fold(text) LIKE wdc_fold('%word%')`, which the
 * trigram indexes of migration 5 answer). The words combine with `AND` (with `or()`, any of them); the texts of a
 * word, with `OR`.
 */
import type { WordsCriterion } from 'petshop-backend-domain';
import { TextCriterion } from 'wdc-persistence-domain';
import { and, CriterionTranslator, or, type Condition, type Field } from 'wdc-persistence-sql';

/** The word anywhere in the text, accents and case aside (the framework's `FLIKE`). */
export function containsFolded(text: Field<string | null>, word: string): Condition {
  const criterion = new TextCriterion<undefined>(undefined, 'search');
  criterion.containingFolded(word);
  return CriterionTranslator.translate(text, criterion)!;
}

/** Each word of the criterion in one of the texts `textsOf(word)` gives (conditions over them); `null` when unset. */
export function foldedWords(criterion: WordsCriterion<unknown>, textsOf: (word: string) => Condition[]): Condition | null {
  if (!criterion.isSet()) return null;
  const each = criterion.values().map((word) => or(...textsOf(word)));
  return criterion.disjunctive() ? or(...each) : and(...each);
}
