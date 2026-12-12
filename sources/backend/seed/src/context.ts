/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * What every generator receives: the anchor date (the database's "today"), the generated period and one random
 * generator per domain.
 */
import { addDays, at } from 'petshop-backend-domain/util/dates';
import { Rng } from './rng';

/** The demo's fixed seed. */
export const SEED = 'patas-e-cia';

/** Generation version: when the shape of the data changes, the number changes (a database of another version is loaded again; the browser one is replaced by the new ready database). 5: lists in child tables; 6: supplier contacts and purchase order items in child tables; 7: the phase 2 subjects merged (every collection through its repository); 8: the stored sort keys and search texts of the products, categories and suppliers (SQL); 9: the products' stored stock totals (SQL). */
export const SEED_VERSION = 9;

/** Generation context. */
export interface SeedContext {
  /** Anchor date (`YYYY-MM-DD`). */
  anchor: string;
  /** The database's "now": the anchor at 11:00 (the day has already started, there are still free slots). */
  now: string;
  /** First generated day (6 months before the anchor). */
  first: string;
  /** Last day of the schedule (1 month after the anchor). */
  last: string;
  /** The domain's generator. */
  rng(domain: string): Rng;
}

/** Builds the context for an anchor. */
export function seedContext(anchor: string, seed = SEED): SeedContext {
  return {
    anchor,
    now: at(anchor, 11 * 60),
    first: addDays(anchor, -182),
    last: addDays(anchor, 31),
    rng: (domain) => new Rng(`${seed}:${domain}`),
  };
}
