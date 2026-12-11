/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { ComparableCriterion, Criterion, TextCriterion, type Criteria } from 'wdc-framework-domain';

type AnyCriterion = Criterion<unknown, unknown>;

/** Base of the pet shop criteria: keeps the criteria created, the `anyOf` groups and the requested ordering. */
export abstract class PetshopCriteria implements Criteria {
  /** Requested ordering (each entity declares its own); absent = the table order (insertion order). */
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
