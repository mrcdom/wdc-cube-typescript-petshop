/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * SQL → the `pets` index. The pets are read through the domain's repositories (no table is known here), with
 * projections: the record and the customer's name in English (the default language), the species' and the breed's
 * names in each language (`repo.withLocale`: the fallbacks the SQL reads apply). The derived texts follow the SQL
 * rules: the sort key (`sortKey`) and the search text (`Words.fold`), absent for an empty text.
 */
import { fetchAll, PetCriteria, type Locale, type Pet, type PetshopRepo, type SearchChanges } from 'petshop-backend-domain';
import { sortKey } from 'petshop-backend-domain/util/text';
import { SIZES } from 'petshop-shared-api';
import { ProjectionValues, RowCap, Words } from 'wdc-persistence-domain';
import type { DocQuery } from 'wdc-persistence-elastic';
import type { PetDocument } from './pet_document';

const PV = ProjectionValues.INSTANCE;

/** How many pets one step reads (and writes, in one `bulk`). */
const STEP = RowCap.MAX_ROWS;

/** The sort key of a text, absent when empty. */
function sortOf(text: string | null | undefined): string | undefined {
  return text ? sortKey(text) : undefined;
}

/** The search text of a text, absent when empty (`Words.fold`). */
function searchOf(text: string | null | undefined): string | undefined {
  return (text && Words.fold(text)) || undefined;
}

/** A text as read, absent when there is none. */
function textOf(text: string | null | undefined): string | undefined {
  return text || undefined;
}

/** The pets' documents, read from SQL; written to the index in steps. */
export class PetIndexer {
  constructor(readonly documents: DocQuery<PetDocument>) {}

  /** Writes every pet again, then deletes the documents of the pets no longer there. */
  async rebuild(repo: PetshopRepo): Promise<number> {
    // prettier-ignore
    const ids = (await fetchAll(repo.pets, new PetCriteria()
      .withProjection({ id: PV.i64 }))).map((p) => p.id!);

    for (let i = 0; i < ids.length; i += STEP) {
      const docs = await this.#read(repo, ids.slice(i, i + STEP));
      // the last step makes every one visible (and to the deletion of the others, which searches)
      await this.documents.bulk(
        docs.map((doc) => ({ save: doc })),
        { refresh: i + STEP >= ids.length },
      );
    }
    const keep = { terms: { [this.documents.field('id').exact]: ids } };
    await this.documents.deleteWhere(ids.length === 0 ? null : { bool: { must_not: [keep] } }, { refresh: true });
    return ids.length;
  }

  /**
   * Writes again the pets a transaction touched: those written, and those of the customers, species and breeds
   * renamed; a pet no longer found is deleted.
   */
  async reindex(repo: PetshopRepo, changes: SearchChanges): Promise<void> {
    const customers = [...(changes.get('customerNames') ?? [])];
    const species = [...(changes.get('species') ?? [])];
    const breeds = [...(changes.get('breeds') ?? [])];
    // the pets of the names changed (`in([])`: none)
    // prettier-ignore
    const related = customers.length + species.length + breeds.length === 0 ? [] : await fetchAll(repo.pets, new PetCriteria()
      .withAnyOf(
        new PetCriteria().customerId().in(customers),
        new PetCriteria().speciesId().in(species),
        new PetCriteria().breedId().in(breeds))
      .withProjection({ id: PV.i64 }));

    const ids = [...new Set([...(changes.get('pets') ?? []), ...related.map((p) => p.id!)])];
    for (let i = 0; i < ids.length; i += STEP) {
      const step = ids.slice(i, i + STEP);
      const docs = await this.#read(repo, step);
      const found = new Set(docs.map((doc) => doc.id));
      const gone = step.filter((id) => !found.has(id));
      await this.documents.bulk([...docs.map((doc) => ({ save: doc })), ...gone.map((id) => ({ delete: id }))], { refresh: 'wait_for' });
    }
  }

  /** The documents of these pets (those that exist), in the order of the keys. */
  async #read(repo: PetshopRepo, ids: readonly number[]): Promise<PetDocument[]> {
    if (ids.length === 0) return [];
    // one read after the other: they may share a connection
    const ofLocale = (locale: Locale) => this.#names(repo.withLocale(locale), ids);
    const en = await this.#records(repo.withLocale('en-US'), ids);
    const pt = await ofLocale('pt-BR');
    const it = await ofLocale('it-IT');
    return en.map((p) => {
      const id = p.id!;
      const ptp = pt.get(id);
      const itp = it.get(id);
      const breed = (pet: Pet | undefined) => (p.breed?.id == null ? undefined : pet?.breed?.name);
      return {
        id,
        name: textOf(p.name),
        size: p.size,
        sizeRank: p.size === undefined ? undefined : SIZES.indexOf(p.size),
        sex: p.sex,
        birth: textOf(p.birth),
        customerId: p.customer?.id ?? undefined,
        customerName: textOf(p.customer?.name),
        speciesId: textOf(p.species?.id),
        breedId: p.breed?.id ?? undefined,
        speciesNameEn: textOf(p.species?.name),
        speciesNamePt: textOf(ptp?.species?.name),
        speciesNameIt: textOf(itp?.species?.name),
        breedNameEn: textOf(breed(p)),
        breedNamePt: textOf(breed(ptp)),
        breedNameIt: textOf(breed(itp)),
        nameSort: sortOf(p.name),
        customerSort: sortOf(p.customer?.name),
        speciesSortEn: sortOf(p.species?.name),
        speciesSortPt: sortOf(ptp?.species?.name),
        speciesSortIt: sortOf(itp?.species?.name),
        breedSortEn: sortOf(breed(p)),
        breedSortPt: sortOf(breed(ptp)),
        breedSortIt: sortOf(breed(itp)),
        nameSearch: searchOf(p.name),
        customerSearch: searchOf(p.customer?.name),
        speciesSearchEn: searchOf(p.species?.name),
        speciesSearchPt: searchOf(ptp?.species?.name),
        speciesSearchIt: searchOf(itp?.species?.name),
        breedSearchEn: searchOf(breed(p)),
        breedSearchPt: searchOf(breed(ptp)),
        breedSearchIt: searchOf(breed(itp)),
      };
    });
  }

  /** The records in the default language: every field the document keeps, the customer's name. */
  async #records(repo: PetshopRepo, ids: readonly number[]): Promise<Pet[]> {
    // prettier-ignore
    return fetchAll(repo.pets, new PetCriteria()
      .petId().in(ids)
      .withProjection({
        id:       PV.i64,
        name:     PV.str,
        size:     'M',
        sex:      'M',
        birth:    PV.str,
        customer: { id: PV.i64, name: PV.str },
        species:  { id: PV.str, name: PV.str },
        breed:    { id: PV.i64, name: PV.str },
      }));
  }

  /** The species' and the breed's names in the repo's language, by pet. */
  async #names(repo: PetshopRepo, ids: readonly number[]): Promise<Map<number, Pet>> {
    // prettier-ignore
    const found = await fetchAll(repo.pets, new PetCriteria()
      .petId().in(ids)
      .withProjection({ id: PV.i64, species: { id: PV.str, name: PV.str }, breed: { id: PV.i64, name: PV.str } }));

    return new Map(found.map((p) => [p.id!, p]));
  }
}
