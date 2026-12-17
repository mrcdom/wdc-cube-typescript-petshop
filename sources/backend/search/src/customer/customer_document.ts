/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import type { CustomerActivity } from './customer_activity';

/**
 * A customer as the index stores it (one document per customer, the `customers` index), written from SQL
 * (`CustomerIndexer`): only what the list and its panel search, filter, count and order by — the row itself (the CEP,
 * the address, the phones, the unit's name) is read from SQL by key. The texts the list orders by keep their sort keys
 * (`sortKey`), absent where the text is empty; the name, the CPF and the e-mail are searched on their `fold`
 * subfields, the phones by one folded text. No text is translated: one mapping serves every language.
 *
 * The situation is not stored: it depends on the reference day. The document keeps what it is computed from — the
 * balance, the registration's day and the activity days — and the search repository turns a situation into conditions
 * on them for the day (`customerSituationOn`).
 */
export interface CustomerDocument {
  id?: number;
  name?: string;
  cpf?: string;
  email?: string;
  referredBy?: number;
  marketing?: boolean;
  /** Cents; negative: the customer owes. */
  balance?: number;
  /** `YYYY-MM-DDTHH:MM`. */
  createdAt?: string;
  /** The registration's day (`dates.dayNumber`): activity too. */
  createdDay?: number;
  unitId?: number;
  petCount?: number;

  nameSort?: string;
  cpfSort?: string;
  unitSort?: string;

  /** The phones' search texts, one after the other, separated by a space (a word never holds one). */
  phonesSearch?: string;

  /** The days of the visits and the paid sales, each once. */
  activity?: CustomerActivity[];
}
