/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 */
import { ComparableCriterion, Criterion, TextCriterion, type Criteria } from 'wdc-framework-domain';

type AnyCriterion = Criterion<unknown, unknown>;

/** Base dos critérios do pet shop: guarda os critérios criados, os grupos `anyOf` e a ordenação pedida. */
export abstract class PetshopCriteria implements Criteria {
  /** Ordenação pedida (cada entidade declara as suas); ausente = a ordem da tabela (a de inclusão). */
  orderBy?: string | undefined;
  readonly #all: AnyCriterion[] = [];
  #anyOf: Criteria[] = [];

  protected comparable<T>(name: string): ComparableCriterion<this, T> {
    const criterion = new ComparableCriterion<this, T>(this, name);
    this.#all.push(criterion as AnyCriterion);
    return criterion;
  }

  /** Registra um critério de classe própria (ver `SituationCriterion`). */
  protected own<T extends AnyCriterion>(criterion: T): T {
    this.#all.push(criterion);
    return criterion;
  }

  protected text(name: string): TextCriterion<this> {
    const criterion = new TextCriterion<this>(this, name);
    this.#all.push(criterion as AnyCriterion);
    return criterion;
  }

  /** Grupos alternativos: a linha atende se atender a qualquer um (`OR` entre grupos, `AND` com os demais critérios). */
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
