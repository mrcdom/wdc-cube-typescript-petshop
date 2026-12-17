/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { Criterion, InvalidRequestException } from 'wdc-persistence-domain';
import { normalize } from './util/text';

/**
 * A text search: each `EQ` request is a normalized word (`normalize`: no accents, lowercase) that has to appear in the
 * searched texts, normalized the same way (the requests combine with `AND`: every word appears). The entity's
 * criteria document which texts are searched; the repositories compare by substring, folded in the query
 * (`containingFolded`: `wdc_fold(column) LIKE wdc_fold('%word%')`) or, for the products and categories, over the
 * stored `*_search` columns (`strpos`).
 */
export class WordsCriterion<C> extends Criterion<C, string> {
  /** Every word of the text (normalized, split by spaces). An empty or blank text adds no request. */
  words(text: string | null | undefined): C {
    for (const word of normalize(text ?? '').split(' ')) if (word) this.eq(word);
    return this.owner();
  }

  /** The requested values (each `EQ`); another operator is refused. */
  values(): string[] {
    return this.predicates().map((p) => {
      if (p.operator !== 'EQ' || p.values[0] == null) throw new InvalidRequestException(`criterion '${this.name()}': only eq applies`);
      return p.values[0] as string;
    });
  }
}
