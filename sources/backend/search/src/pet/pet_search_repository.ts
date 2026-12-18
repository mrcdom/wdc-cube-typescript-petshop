/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The pet list over the index (`PetshopRepo.petList` when the backend has a search side): the criteria of
 * `PetRepositoryImpl`, with its answers, and every order of the list (which the SQL repository leaves to the service),
 * over the documents read in the request's language (`petEntries`).
 *
 * - The texts order by their sort keys (code points, as the Portuguese collation the service sorts by), an absent key
 *   last ascending and first descending (an empty text, an unknown birth: last, then first); the size by its position
 *   in `SIZES`; every order ends with the id.
 * - The search: each word, folded (`Words.fold`), inside the folded name, the customer's name, or the species' or the
 *   breed's name in the language (`containingFolded` on their `fold` subfields), as SQL's folded patterns.
 * - A slice past the last pet answers nothing, as SQL does, also where it would end past the index's window.
 * - The index answers the keys of the slice and the total; the rows come from SQL by key (`rowsByKey`), with the
 *   projection asked for, as the SQL repository reads them.
 */
import {
  fetchAll,
  Pet,
  PetCriteria,
  petListOrderTerms,
  type CountGroup,
  type PetListOrderField,
  type PetListRepository,
  type PetPanelCount,
  type PetRepository,
} from 'petshop-backend-domain';
import { InvalidRequestException, ProjectionValues, RowCap, TextCriterion, Words, type Counted } from 'wdc-persistence-domain';
import { countEachOver } from '../count_each';
import { EsCriterionTranslator as T, type DocQuery, type DocSort, type EsQuery } from 'wdc-persistence-elastic';
import { PETS_MAX_RESULT_WINDOW } from './pet_documents';
import type { PetEntry } from './pet_entry';
import { asksKeyOnly, rowsByKey } from '../rows_by_key';

const PV = ProjectionValues.INSTANCE;

/** How many values of a field a panel's count reads at least (the species, the sizes: a few). */
const PANEL_LIMIT = 100;

export class PetSearchRepository implements PetListRepository {
  constructor(
    readonly entries: DocQuery<PetEntry>,
    /** The request's SQL repository: the rows by key. */
    readonly rows: PetRepository,
  ) {}

  /** Every term of `PET_LIST_ORDER_FIELDS`. */
  orders(orderBy: string): boolean {
    try {
      petListOrderTerms(orderBy);
      return true;
    } catch {
      return false;
    }
  }

  count(criteria: PetCriteria): Promise<number> {
    return this.entries.fetchCount(this.#where(criteria));
  }

  /** The count of each case with the criteria (`countEachOver`): with a group, one aggregate by the field. */
  countEach<K extends string>(criteria: PetCriteria, cases: { readonly [P in K]: PetCriteria }, group?: CountGroup): Promise<Record<K, number>> {
    const conditions = Object.fromEntries(Object.entries<PetCriteria>(cases).map(([key, which]) => [key, this.#where(which)])) as Record<K, EsQuery | null>;
    return countEachOver(this.entries, this.#where(criteria), conditions, group);
  }

  /**
   * The panel's counts under one criteria in one search (`distinctValuesOf`, a field per group): the criteria's documents
   * matched once, where one aggregate per group matched them again each time (on Orama, a search of every document
   * matched: docs/search.md). Each case's count is its value's.
   */
  async panelOf<N extends string>(criteria: PetCriteria, counts: { readonly [P in N]: PetPanelCount }): Promise<Record<N, Record<string, number>>> {
    const names = Object.keys(counts) as N[];
    const fields = [...new Set(names.map((name) => counts[name].group))];
    if (fields.length === 0) return {} as Record<N, Record<string, number>>;
    // every value of each field: a case past the limit would be missed
    const limit = Math.max(PANEL_LIMIT, ...names.map((name) => Object.keys(counts[name].cases).length));
    const read = await this.entries.distinctValuesOf(fields as (keyof PetEntry & string)[], this.#where(criteria), { limit, blank: false });
    const byField = new Map(fields.map((field) => [field, new Map((read[field]?.values ?? []).map((v) => [String(v.value), v.count]))]));
    return Object.fromEntries(
      names.map((name) => {
        const values = byField.get(counts[name].group)!;
        return [name, Object.fromEntries(Object.keys(counts[name].cases).map((key) => [key, values.get(key) ?? 0]))];
      }),
    ) as Record<N, Record<string, number>>;
  }

  async fetch(criteria: PetCriteria, offset = 0, limit = 0): Promise<Pet[]> {
    if (this.#pastWindow(offset, limit) && offset >= (await this.count(criteria))) return [];
    // prettier-ignore
    const keys = await this.entries.fetch({ id: PV.i64 }, this.#where(criteria), {
      orderBy: this.#order(criteria),
      offset,
      limit:   RowCap.queryLimit(offset, limit),
    });
    return this.#rowsOf(RowCap.fetched(limit, keys), criteria);
  }

  async fetchAndCount(criteria: PetCriteria, offset = 0, limit = 0): Promise<Counted<Pet>> {
    if (this.#pastWindow(offset, limit)) {
      const totalItems = await this.count(criteria);
      if (offset >= totalItems) return { items: [], totalItems };
    }
    // prettier-ignore
    const { items, totalItems } = await this.entries.fetchAndCount({ id: PV.i64 }, this.#where(criteria), {
      orderBy: this.#order(criteria),
      offset,
      limit:   RowCap.queryLimit(offset, limit),
    });
    return { items: await this.#rowsOf(RowCap.fetched(limit, [...items]), criteria), totalItems };
  }

  /** The rows of the keys the index answered, in its order: from SQL, with the projection asked for. */
  #rowsOf(keys: readonly PetEntry[], criteria: PetCriteria | null | undefined): Promise<Pet[]> {
    const ids = keys.map((entry) => entry.id!);
    const projection = criteria?.projection;
    if (asksKeyOnly(projection)) return Promise.resolve(ids.map((id) => Object.assign(new Pet(), { id })));
    return rowsByKey(ids, (step) =>
      // prettier-ignore
      fetchAll(this.rows, new PetCriteria()
        .petId().in([...step])
        .withProjection(projection ?? undefined)),
    );
  }

  /** Whether the slice ends past the index's window (the engine refuses it). */
  #pastWindow(offset: number, limit: number): boolean {
    return offset + RowCap.queryLimit(offset, limit) > PETS_MAX_RESULT_WINDOW;
  }

  #where(criteria: PetCriteria | null | undefined): EsQuery | null {
    return new ApplyConditions(this.entries).apply(criteria);
  }

  /** The requested order (the id breaking the ties: the mapping adds it); none: by id. */
  #order(criteria: PetCriteria | null | undefined): DocSort[] {
    if (!criteria?.orderBy) return [this.entries.field('id').asc()];
    return petListOrderTerms(criteria.orderBy).map(({ field, desc }) => this.#sortOf(field, desc));
  }

  /** The sort of a field: its sort key for a text, the position for the size, the value for the others. */
  #sortOf(field: PetListOrderField, desc: boolean): DocSort {
    const f = (name: keyof PetEntry & string) => (desc ? this.entries.field(name).desc() : this.entries.field(name).asc());
    switch (field) {
      case 'name':
        return f('nameSort');
      case 'customerName':
        return f('customerSort');
      case 'speciesName':
        return f('speciesSort');
      case 'breedName':
        return f('breedSort');
      case 'birth':
        return f('birth');
      case 'size':
        return f('sizeRank');
      default:
        return f('id');
    }
  }
}

/** The pets' criteria → a query over the documents of a language. */
class ApplyConditions {
  constructor(readonly entries: DocQuery<PetEntry>) {}

  apply(criteria: PetCriteria | null | undefined): EsQuery | null {
    if (criteria == null) return null;
    if (criteria.fatherId().isSet() || criteria.motherId().isSet()) throw new InvalidRequestException('the pet list does not filter by the parents');
    const f = (name: keyof PetEntry & string) => this.entries.field(name);
    return T.and([
      T.translate(f('id'), criteria.petId()),
      T.translate(f('customerId'), criteria.customerId()),
      T.translate(f('speciesId'), criteria.speciesId()),
      T.translate(f('breedId'), criteria.breedId()),
      T.translate(f('name'), criteria.name()),
      T.translate(f('size'), criteria.size()),
      this.search(criteria.search()),
      T.anyOf(criteria.anyOf() as PetCriteria[], (group) => this.apply(group)),
    ]);
  }

  /** Each word inside the folded name, customer's name, species' or breed's name (in the language); all of them (`or()`: any). */
  search(criterion: ReturnType<PetCriteria['search']>): EsQuery | null {
    if (!criterion.isSet()) return null;
    const each = criterion.values().map((text) => {
      const word = Words.fold(text);
      const inside = (name: keyof PetEntry & string) => {
        const pattern = new TextCriterion<undefined>(undefined, 'search');
        pattern.containingFolded(word);
        return T.translate(this.entries.field(name), pattern);
      };
      return T.or([inside('name'), inside('customerSearch'), inside('speciesSearch'), inside('breedSearch')]);
    });
    return criterion.disjunctive() ? T.or(each) : T.and(each);
  }
}
