/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Subject `schedule` (resources `/visits` and `/services`): the visit and its timeline, the catalog service
 * and the price table by animal size, the free slots, the service categories, the scheduling and service
 * requests and the subject's errors.
 */
import type { AnimalSize } from '../pets/pet_types';
import { restError, RestErrors } from '../rest_error';

/** Statuses of a visit, in flow order. */
export const VISIT_STATUSES = ['scheduled', 'confirmed', 'in_progress', 'ready', 'picked_up', 'cancelled'] as const;
/** Status of a visit. */
export type VisitStatus = (typeof VISIT_STATUSES)[number];

/** Catalog service. */
export interface Service {
  id: number;
  category: string;
  name: string;
  minutes: number;
  /** Price by animal size, in cents. */
  prices: Record<AnimalSize, number>;
  color: string;
}

/** Event in a visit's timeline. */
export interface VisitEvent {
  at: string;
  status: VisitStatus;
  userId: number;
  note: string;
}

/** Visit in the schedule. */
export interface Visit {
  id: number;
  unitId: number;
  petId: number;
  serviceIds: number[];
  professionalId: number;
  start: string;
  end: string;
  status: VisitStatus;
  notes: string;
  events: VisitEvent[];
}

/** Visit with the names for the schedule. */
export type VisitRow = Visit & {
  petName: string;
  speciesId: string;
  customerId: number;
  customerName: string;
  serviceNames: string[];
  /** Category of the first service (the schedule's "type"). */
  category: string;
  /** Color of the first service. */
  color: string;
  professionalName: string;
  /** Value by the pet's size, in cents. */
  price: number;
};

/** A professional's free slot. */
export interface FreeSlot {
  professionalId: number;
  professionalName: string;
  start: string;
  end: string;
}

/** Service category (the schedule's "type"), with the color. */
export interface ServiceCategory {
  id: string;
  name: string;
  color: string;
}

/** Scheduling request. */
export interface NewVisit {
  unitId: number;
  petId: number;
  serviceIds: number[];
  professionalId: number;
  start: string;
  notes: string;
}

/** Fields of a new (or changed) service. */
export type ServiceDraft = Omit<Service, 'id'>;

/** Prices of a service (the price table saves several at once). */
export interface ServicePrices {
  id: number;
  prices: Record<AnimalSize, number>;
}

/**
 * The subject's errors. The specific ones have a `reason` (distinguishable on the client); field validation errors are the generic
 * `RestErrors.Validation` (the message says which field).
 */
export const ScheduleErrors = {
  /** The visit does not exist. */
  VisitNotFound: restError(404, 'not_found', 'schedule.visit_not_found', 'visit does not exist'),
  /** The service does not exist. */
  ServiceNotFound: restError(404, 'not_found', 'services.service_not_found', 'service does not exist'),
  /** Query with the end before the start. */
  RangeOrder: restError(400, 'bad_request', 'schedule.range_order', 'inverted range'),
  /** Query with a range that is too long. */
  RangeMax: restError(400, 'bad_request', 'schedule.range_max', 'range too long'),
  /** Malformed service list in the query. */
  ServicesParam: restError(400, 'bad_request', 'schedule.services_param', 'malformed services parameter'),
  /** No service requested. */
  ServiceRequired: restError(422, 'validation', 'schedule.service_required', 'no service'),
  /** Some requested service does not exist. */
  ServiceMissing: restError(422, 'validation', 'schedule.service_missing', 'service in the list does not exist'),
  /** Services of different professionals in the same visit. */
  MixedProfessionals: restError(422, 'validation', 'schedule.mixed_professionals', 'services of different profiles'),
  /** The professional does not provide the service. */
  NotProvided: restError(422, 'validation', 'schedule.not_provided', 'professional does not provide the service'),
  /** The unit is closed on the date. */
  Closed: restError(422, 'validation', 'schedule.closed', 'unit closed'),
  /** Outside opening hours. */
  OutsideHours: restError(422, 'validation', 'schedule.outside_hours', 'outside opening hours'),
  /** Scheduling in another user's unit. */
  NotYourUnit: restError(422, 'validation', 'schedule.not_your_unit', 'unit of another user'),
  /** The pet does not exist. */
  PetMissing: restError(422, 'validation', 'schedule.pet_missing', 'pet does not exist'),
  /** The professional does not exist. */
  ProfessionalMissing: restError(422, 'validation', 'schedule.professional_missing', 'professional does not exist'),
  /** Start in the past. */
  Past: restError(422, 'validation', 'schedule.past', 'start in the past'),
  /** The professional does not work in the unit on the date. */
  NotWorking: restError(409, 'conflict', 'schedule.not_working', 'professional not on the roster'),
  /** The professional already has a visit at that time. */
  Overlap: restError(409, 'conflict', 'schedule.overlap', 'time conflict'),
  /** Moving a visit that has already started (or finished). */
  MoveStatus: restError(409, 'conflict', 'schedule.move_status', 'status does not allow moving'),
  /** Status transition refused. */
  Transition: restError(409, 'conflict', 'schedule.transition', 'status transition refused'),
  /** Invalid field: generic. */
  Invalid: RestErrors.Validation,
} as const;
