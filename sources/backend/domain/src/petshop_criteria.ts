/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { ComparableCriterion, Criterion, TextCriterion, type Criteria } from 'wdc-persistence-domain';

type AnyCriterion = Criterion<unknown, unknown>;

/**
 * Base of the pet shop criteria (`XxxCriteria`, as the Java ones): the criterion fields created, the projection (the
 * fields to fetch, a bean of the entity `E`), the requested ordering and the `anyOf` groups.
 */
export abstract class PetshopCriteria<E = unknown> implements Criteria {
  /** The fields to fetch (a bean whose set fields are asked for); absent = the repository's `newProjection()`. */
  projection?: E | undefined;
  /**
   * Requested ordering: one of the orderings the entity provisions (each criteria documents its own; the repository
   * translates it to columns, with the key as tie-breaker). Absent = by key (insertion order).
   */
  orderBy?: string | undefined;
  readonly #all: AnyCriterion[] = [];
  #anyOf: Criteria[] = [];

  protected comparable<T>(name: string): ComparableCriterion<this, T> {
    const criterion = new ComparableCriterion<this, T>(this, name);
    this.#all.push(criterion as AnyCriterion);
    return criterion;
  }

  /** Registers a criterion of its own class (see `SituationCriterion`). */
  protected own<T extends AnyCriterion>(criterion: T): T {
    this.#all.push(criterion);
    return criterion;
  }

  protected text(name: string): TextCriterion<this> {
    const criterion = new TextCriterion<this>(this, name);
    this.#all.push(criterion as AnyCriterion);
    return criterion;
  }

  /** Alternative groups: a row matches if it matches any of them (`OR` between groups, `AND` with the other criteria). */
  withAnyOf(...groups: this[]): this {
    this.#anyOf = [...groups];
    return this;
  }

  withProjection(projection: E | undefined): this {
    this.projection = projection;
    return this;
  }

  withOrderBy(orderBy: string | undefined): this {
    this.orderBy = orderBy;
    return this;
  }

  criterions(): readonly AnyCriterion[] {
    return this.#all;
  }

  anyOf(): readonly Criteria[] {
    return this.#anyOf;
  }
}
