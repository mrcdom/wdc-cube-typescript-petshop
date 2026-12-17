/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * SQL → the `customers` index. The customers are read through the domain's repositories (no table is known here),
 * with projections: the record with the phones, the unit's name and the pet count; the activity days from the
 * non-cancelled visits of their pets and the paid sales to them (each day once, as `dates.dayNumber`). The derived
 * texts follow the SQL rules: the sort key (`sortKey`) and the search text (`Words.fold`), absent for an empty text.
 */
import {
  CustomerCriteria,
  dates,
  fetchAll,
  PetCriteria,
  SaleCriteria,
  VisitCriteria,
  type Customer,
  type PetshopRepo,
  type SearchChanges,
} from 'petshop-backend-domain';
import { sortKey } from 'petshop-backend-domain/util/text';
import { ProjectionValues, RowCap, Words } from 'wdc-persistence-domain';
import type { DocQuery } from 'wdc-persistence-elastic';
import type { CustomerDocument } from './customer_document';

const PV = ProjectionValues.INSTANCE;

/** How many customers one step reads (and writes, in one `bulk`). */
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
  return text ?? undefined;
}

/** The customers' documents, read from SQL; written to the index in steps. */
export class CustomerIndexer {
  constructor(readonly documents: DocQuery<CustomerDocument>) {}

  /** Writes every customer again, then deletes the documents of the customers no longer there. */
  async rebuild(repo: PetshopRepo): Promise<number> {
    // prettier-ignore
    const ids = (await fetchAll(repo.customers, new CustomerCriteria()
      .withProjection({ id: PV.i64 }))).map((c) => c.id!);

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
   * Writes again the customers a transaction touched: those reported (their record, their pets, the visits of their
   * pets, their sales) and those of the units renamed; a customer no longer found is deleted.
   */
  async reindex(repo: PetshopRepo, changes: SearchChanges): Promise<void> {
    // the customers of the units renamed (`in([])`: none)
    const units = [...(changes.get('unitNames') ?? [])];
    // prettier-ignore
    const ofUnits = units.length === 0 ? [] : await fetchAll(repo.customers, new CustomerCriteria()
      .unitId().in(units)
      .withProjection({ id: PV.i64 }));

    const ids = [...new Set([...(changes.get('customers') ?? []), ...ofUnits.map((c) => c.id!)])];
    for (let i = 0; i < ids.length; i += STEP) {
      const step = ids.slice(i, i + STEP);
      const docs = await this.#read(repo, step);
      const found = new Set(docs.map((doc) => doc.id));
      const gone = step.filter((id) => !found.has(id));
      await this.documents.bulk([...docs.map((doc) => ({ save: doc })), ...gone.map((id) => ({ delete: id }))], { refresh: 'wait_for' });
    }
  }

  /** The documents of these customers (those that exist), in the order of the keys. */
  async #read(repo: PetshopRepo, ids: readonly number[]): Promise<CustomerDocument[]> {
    if (ids.length === 0) return [];
    // one read after the other: they may share a connection
    const customers = await this.#records(repo, ids);
    const activity = await this.#activity(repo, ids);
    return customers.map((c) => {
      const id = c.id!;
      const phones = (c.phones ?? []).map((p) => p.phone ?? '').filter((phone) => phone !== '');
      return {
        id,
        name: textOf(c.name),
        cpf: textOf(c.cpf),
        email: textOf(c.email),
        cep: textOf(c.cep),
        address: textOf(c.address),
        phones,
        referredBy: c.referredBy?.id ?? undefined,
        marketing: c.marketing,
        balance: c.balance ?? 0,
        createdAt: textOf(c.createdAt),
        createdDay: c.createdAt ? dates.dayNumber(c.createdAt) : undefined,
        unitId: c.unit?.id ?? undefined,
        unitName: textOf(c.unit?.name),
        petCount: c.petCount ?? 0,
        nameSort: sortOf(c.name),
        cpfSort: sortOf(c.cpf),
        unitSort: sortOf(c.unit?.name),
        nameSearch: searchOf(c.name),
        cpfSearch: searchOf(c.cpf),
        emailSearch: searchOf(c.email),
        phonesSearch: phones.map((phone) => Words.fold(phone)).join(' ') || undefined,
        activity: [...(activity.get(id) ?? [])].sort((a, b) => a - b).map((day) => ({ day })),
      };
    });
  }

  /** The records: every field the document keeps, the phones, the unit's name and the pet count. */
  async #records(repo: PetshopRepo, ids: readonly number[]): Promise<Customer[]> {
    // prettier-ignore
    return fetchAll(repo.customers, new CustomerCriteria()
      .customerId().in(ids)
      .withProjection({
        id:         PV.i64,
        name:       PV.str,
        cpf:        PV.str,
        phones:     PV.singletonList({ phone: PV.str }),
        email:      PV.str,
        cep:        PV.str,
        address:    PV.str,
        referredBy: { id: PV.i64 },
        marketing:  PV.bool,
        balance:    PV.i32,
        createdAt:  PV.str,
        unit:       { id: PV.i64, name: PV.str },
        petCount:   PV.i32,
      }));
  }

  /** The activity days of these customers: the non-cancelled visits of their pets and the paid sales to them. */
  async #activity(repo: PetshopRepo, ids: readonly number[]): Promise<Map<number, Set<number>>> {
    const out = new Map<number, Set<number>>();
    const touch = (customerId: number | undefined, at: string | undefined) => {
      if (customerId === undefined || !at) return;
      let own = out.get(customerId);
      if (!own) out.set(customerId, (own = new Set()));
      own.add(dates.dayNumber(at));
    };
    // prettier-ignore
    const pets = await fetchAll(repo.pets, new PetCriteria()
      .customerId().in(ids)
      .withProjection({ id: PV.i64, customer: { id: PV.i64 } }));

    const owner = new Map(pets.map((p) => [p.id!, p.customer!.id!]));
    if (owner.size > 0) {
      // prettier-ignore
      const visits = await fetchAll(repo.visits, new VisitCriteria()
        .petId().in([...owner.keys()])
        .status().ne('cancelled')
        .withProjection({ id: PV.i64, pet: { id: PV.i64 }, start: PV.str }));

      for (const v of visits) touch(owner.get(v.pet!.id!), v.start);
    }
    // prettier-ignore
    const sales = await fetchAll(repo.sales, new SaleCriteria()
      .customerId().in(ids)
      .status().eq('paid')
      .withProjection({ id: PV.i64, customer: { id: PV.i64 }, at: PV.str }));

    for (const s of sales) touch(s.customer?.id ?? undefined, s.at);
    return out;
  }
}
