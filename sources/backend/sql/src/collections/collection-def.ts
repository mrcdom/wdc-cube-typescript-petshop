/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * What is declared for each collection for the SQL mapping (see `tables.ts`).
 */

/** The declared mapping of a collection. */
export interface CollectionDef {
  /** The collection's fields, in contract order: `field:type` (`?` = optional); the key first. */
  readonly fields: readonly string[];
  /** The key: `id`, except for stock (product × unit). */
  readonly keys?: readonly string[];
  /**
   * How the collection's criteria (the core's `XxxCriteria`) reach the columns: the criterion name → the record
   * field (its column). `anyItem:<field>` = some item of the `jsonb` list matches (`users.unitId`: `unitIds` contains
   * the unit). `situation:` = the customer's situation (`customer-situation.ts`). Translatable text is compared in
   * the context's language (see `repository.ts`).
   */
  readonly criteria: Readonly<Record<string, string>>;
}
