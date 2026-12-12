/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { Criterion, InvalidRequestException } from 'wdc-persistence-domain';

/**
 * A criterion over a list field (a product's tags): each `EQ` request asks that the list holds the value, and the
 * requests combine with `AND` (with `or()`, any of them). The backends translate each request (SQL: `jsonb`
 * containment; memory: `includes`); no other operator applies.
 */
export class ContainsAllCriterion<C, T> extends Criterion<C, T> {
  /** The list holds every one of the values. `null`/`undefined` (or none) adds no request. */
  all(values: Iterable<T> | null | undefined): C {
    for (const value of values ?? []) this.eq(value);
    return this.owner();
  }

  /** The requested values (each `EQ`); another operator is refused. */
  values(): T[] {
    return this.predicates().map((p) => {
      if (p.operator !== 'EQ' || p.values[0] == null) throw new InvalidRequestException(`criterion '${this.name()}': only eq/all apply`);
      return p.values[0] as T;
    });
  }
}
