/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Writes to the wizard's scope what derives from the data at hand: the service choices, the customer and
 * their pets, the professionals and the times. Receives the scope EXPLICITLY from the presenter, which decides when to
 * write (on its turn: flip, action or delivery); the calculations come from `schedule-new-choices`.
 */
import { apiUrl } from '../../../../../infra/index';
import type { FreeSlot } from '../schedule-query';
import type { ScheduleNewScope } from './schedule-new.scope';
import { checkServices, parseTime, petChoiceOf, professionalChoicesOf, serviceChoicesOf, slotGroupsOf, slotsNoteOf } from './schedule-new-choices';
import type { NewVisitCatalog, NewVisitFetched } from './schedule-new-data';

/** Services offered with the price by the pet's size; checks whether they fit in one booking. */
export function writeServices(s: ScheduleNewScope, catalog: NewVisitCatalog | undefined): void {
  if (!catalog) return;
  const choices = serviceChoicesOf(catalog, s.petInfo?.size ?? 'M');
  if (choices.map((c) => c.label).join() !== s.serviceChoices.map((c) => c.label).join()) s.serviceChoices = choices;
  const { services, error } = checkServices(catalog, s.services);
  if (services.length !== s.services.length) s.services = services;
  s.servicesError = error;
}

/** The customer and their pets; a customer that no longer exists starts over at the customer, a pet that is not theirs leaves. */
export function writeCustomer(s: ScheduleNewScope, customer: NonNullable<NewVisitFetched['customer']>): void {
  s.customerInfo = customer.info;
  // the photo comes as an API path; the view receives the ready address
  s.pets = customer.pets.map((pet) => petChoiceOf(pet, apiUrl));
  if (!customer.info) {
    s.customer = undefined;
    s.pet = undefined;
  } else if (s.pet !== undefined && !s.pets.some((pet) => pet.id === s.pet)) {
    s.pet = undefined;
  }
}

/** The professionals combo of the times, keeping the choice if it still exists. */
export function writeProfessionals(s: ScheduleNewScope, slots: readonly FreeSlot[]): void {
  const choices = professionalChoicesOf(slots);
  const current = s.professionalChoices[s.professionalFilter]?.id;
  if (choices.map((c) => c.label).join() !== s.professionalChoices.map((c) => c.label).join()) s.professionalChoices = choices;
  s.professionalFilter = Math.max(
    0,
    choices.findIndex((c) => c.id === current),
  );
}

/** The times per professional, with the professional and "from" filters. */
export function writeSlots(s: ScheduleNewScope, slots: readonly FreeSlot[]): void {
  const groups = slotGroupsOf(slots, s.professionalChoices[s.professionalFilter]?.id, parseTime(s.fromTime));
  s.slotGroups = groups;
  if (s.slotsNote === '' || !s.slotsLoading) s.slotsNote = slotsNoteOf(slots.length, groups.length);
}
