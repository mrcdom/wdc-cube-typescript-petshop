/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import type { VisitServiceFact } from './visit_service_fact';

/**
 * A visit as the index stores it (one document per visit, the `visits` index), written from SQL (`VisitIndexer`): what
 * the reports aggregate — the unit, the pet with its customer, breed and size (today's, as SQL joins them), the
 * professional, the times, the status, the first service and the service lines (a nested list).
 */
export interface VisitDocument {
  id?: number;
  unitId?: number;
  petId?: number;
  /** The pet's customer; absent when the pet is gone. */
  customerId?: number;
  /** The pet's breed; absent without one, or when the pet is gone. */
  breedId?: number;
  /** The pet's size; absent when the pet is gone. */
  petSize?: string;
  professionalId?: number;
  /** `YYYY-MM-DDTHH:MM`. */
  start?: string;
  /** The minutes of `start` (`minuteOf`): what its ranges compare. */
  minute?: number;
  /** `YYYY-MM-DDTHH:MM`. */
  end?: string;
  /** The day of `start` (`YYYY-MM-DD`): the date the aggregates group by. */
  day?: string;
  status?: string;
  /** The service of the first line (position 1); absent without lines, or when that line has no service. */
  firstServiceId?: number;
  services?: VisitServiceFact[];
}
