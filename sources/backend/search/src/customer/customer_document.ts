/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import type { CustomerActivity } from './customer_activity';

/**
 * A customer as the index stores it (one document per customer, the `customers` index), written from SQL
 * (`CustomerIndexer`): the list's row (the record, the phones, the unit's name, the pet count), the texts' sort keys
 * (`sortKey`) and search texts (`Words.fold`), absent where the text is empty. No text is translated: one mapping
 * serves every language.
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
  cep?: string;
  address?: string;
  /** Digits only, in order. */
  phones?: string[];
  referredBy?: number;
  marketing?: boolean;
  /** Cents; negative: the customer owes. */
  balance?: number;
  /** `YYYY-MM-DDTHH:MM`. */
  createdAt?: string;
  /** The registration's day (`dates.dayNumber`): activity too. */
  createdDay?: number;
  unitId?: number;
  unitName?: string;
  petCount?: number;

  nameSort?: string;
  cpfSort?: string;
  unitSort?: string;

  nameSearch?: string;
  cpfSearch?: string;
  emailSearch?: string;
  /** The phones' search texts, one after the other, separated by a space (a word never holds one). */
  phonesSearch?: string;

  /** The days of the visits and the paid sales, each once. */
  activity?: CustomerActivity[];
}
