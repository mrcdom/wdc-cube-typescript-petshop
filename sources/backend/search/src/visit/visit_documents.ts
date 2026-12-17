/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The `visits` index: every field of the document. With the facts, as the sales: they are for the aggregates. `start`
 * is a keyword (`YYYY-MM-DDTHH:MM`), its ranges over `minute` (`text_minute.ts`: the text's answers, as SQL's over the
 * minute); `day` is the date the aggregates group by. The service lines are a nested list.
 */
import { DocElementBuilder, DocMappingBuilder, type DocElement, type DocQuery, type EsExecutor } from 'wdc-persistence-elastic';
import type { VisitDocument } from './visit_document';
import type { VisitServiceFact } from './visit_service_fact';

/** The logical name of the index (an executor may resolve it to another: a prefix, a version). */
export const VISITS_INDEX = 'visits';

/** The index's own settings: one shard, no replica (a demo's node). */
export const VISITS_INDEX_SETTINGS = {
  index: { number_of_shards: 1, number_of_replicas: 0 },
};

const REQUIRED = { required: true } as const;

/** A service line, an element of the nested `services`. */
// prettier-ignore
export const VISIT_SERVICE: DocElement<VisitServiceFact> = new DocElementBuilder<VisitServiceFact>()
  .setBeanFactory(() => ({}))
  .addI32('position',  'position', REQUIRED)
  .addI64('serviceId')
  .addI64('unitId',    'unitId',   REQUIRED)
  .addStr('petSize')
  .addI64('line',      'line',     REQUIRED)
  .build();

/** The documents of the `visits` index (the writes, the reads, the index's mapping). */
export function visitDocuments(executor: EsExecutor): DocQuery<VisitDocument> {
  // prettier-ignore
  return new DocMappingBuilder<VisitDocument>()
    .setIndex(VISITS_INDEX)
    .setBeanFactory(() => ({}))
    .setExecutor(() => executor)
    .setId('id')
    .addI64       ('id',             'id',     REQUIRED)
    .addI64       ('unitId',         'unitId', REQUIRED)
    .addI64       ('petId',          'petId',  REQUIRED)
    .addI64       ('customerId')
    .addI64       ('breedId')
    .addStr       ('petSize')
    .addI64       ('professionalId')
    .addStr       ('start',          'start',  REQUIRED)
    .addF64       ('minute',         'minute', REQUIRED)
    .addStr       ('end')
    .addDate      ('day',            'day',    { required: true, format: 'yyyy-MM-dd' })
    .addStr       ('status',         'status', REQUIRED)
    .addI64       ('firstServiceId')
    .addNestedList('services',       VISIT_SERVICE)
    .build();
}
