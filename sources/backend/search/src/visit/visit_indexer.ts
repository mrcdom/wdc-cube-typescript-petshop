/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * SQL → the `visits` index. The visits are read through the domain's repositories (no table is known here), with a
 * projection: the record, the pet with its customer, breed and size (today's: the reports join them so), and the
 * service lines.
 */
import { fetchAll, VisitCriteria, type PetshopRepo, type SearchChanges, type Visit } from 'petshop-backend-domain';
import { ProjectionValues, RowCap } from 'wdc-persistence-domain';
import type { DocQuery, EsExecutor } from 'wdc-persistence-elastic';
import { LINE_SPAN } from '../sale/sale_documents';
import { minuteOf } from '../text_minute';
import type { VisitDocument } from './visit_document';

const PV = ProjectionValues.INSTANCE;

/** How many visits one step reads (and writes, in one `bulk`). */
const STEP = RowCap.MAX_ROWS;

/** The visits' documents, read from SQL; written to the index in steps. */
export class VisitIndexer {
  constructor(readonly documents: DocQuery<VisitDocument>) {}

  /** Writes every visit, through `executor` (the index's own by default); the keys written. */
  async writeAll(repo: PetshopRepo, executor?: EsExecutor): Promise<number[]> {
    // prettier-ignore
    const ids = (await fetchAll(repo.visits, new VisitCriteria()
      .withProjection({ id: PV.i64 }))).map((v) => v.id!);

    for (let i = 0; i < ids.length; i += STEP) {
      const docs = await this.#read(repo, ids.slice(i, i + STEP));
      // the last step makes every one visible
      await this.documents.bulk(
        docs.map((doc) => ({ save: doc })),
        { refresh: i + STEP >= ids.length, ...(executor && { executor }) },
      );
    }
    return ids;
  }

  /**
   * Writes again the visits a transaction touched: those written, and those of the pets written (their size, breed or
   * customer); a visit no longer found is deleted.
   */
  async reindex(repo: PetshopRepo, changes: SearchChanges): Promise<void> {
    const pets = [...(changes.get('pets') ?? [])];
    // prettier-ignore
    const ofPets = pets.length === 0 ? [] : await fetchAll(repo.visits, new VisitCriteria()
      .petId().in(pets)
      .withProjection({ id: PV.i64 }));

    const ids = [...new Set([...(changes.get('visits') ?? []), ...ofPets.map((v) => v.id!)])];
    for (let i = 0; i < ids.length; i += STEP) {
      const step = ids.slice(i, i + STEP);
      const docs = await this.#read(repo, step);
      const found = new Set(docs.map((doc) => doc.id));
      const gone = step.filter((id) => !found.has(id));
      await this.documents.bulk([...docs.map((doc) => ({ save: doc })), ...gone.map((id) => ({ delete: id }))], { refresh: i + STEP >= ids.length });
    }
  }

  /** The documents of these visits (those that exist), in the order of the keys. */
  async #read(repo: PetshopRepo, ids: readonly number[]): Promise<VisitDocument[]> {
    if (ids.length === 0) return [];
    // prettier-ignore
    const visits = await fetchAll(repo.visits, new VisitCriteria()
      .visitId().in(ids)
      .withProjection({
        id:           PV.i64,
        unit:         { id: PV.i64 },
        pet:          { id: PV.i64, size: 'M', breed: { id: PV.i64 }, customer: { id: PV.i64 } },
        professional: { id: PV.i64 },
        start:        PV.str,
        end:          PV.str,
        status:       'scheduled',
        services:     PV.singletonList({ position: PV.i32, service: { id: PV.i64 } }),
      }));
    return visits.map((v) => this.#document(v));
  }

  /** A visit's document. */
  #document(v: Visit): VisitDocument {
    const id = v.id!;
    const unitId = v.unit?.id ?? 0;
    const petSize = v.pet?.size ?? undefined;
    const services = (v.services ?? [])
      .map((s, index) => ({ position: s.position ?? index + 1, serviceId: s.service?.id ?? undefined }))
      .sort((a, b) => a.position - b.position)
      .map(({ position, serviceId }) => ({ position, serviceId, unitId, petSize, line: id * LINE_SPAN + position }));
    const start = v.start ?? '';
    return {
      id,
      unitId,
      petId: v.pet?.id ?? 0,
      customerId: v.pet?.customer?.id ?? undefined,
      breedId: v.pet?.breed?.id ?? undefined,
      petSize,
      professionalId: v.professional?.id ?? undefined,
      start,
      minute: minuteOf(start),
      end: v.end || undefined,
      day: start.slice(0, 10),
      status: v.status ?? 'scheduled',
      firstServiceId: services[0]?.serviceId,
      services,
    };
  }
}
