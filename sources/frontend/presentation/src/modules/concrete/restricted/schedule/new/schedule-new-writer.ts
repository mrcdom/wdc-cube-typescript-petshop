/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Escreve no scope do assistente o que deriva dos dados em mãos: as escolhas de serviço, o tutor e os
 * seus pets, os profissionais e os horários. Recebe o scope EXPLICITAMENTE do presenter, que decide quando
 * escrever (na vez dele: flip, ação ou entrega); os cálculos vêm de `schedule-new-choices`.
 */
import { apiUrl } from '../../../../../infra/index';
import type { FreeSlot } from '../schedule-query';
import type { ScheduleNewScope } from './schedule-new.scope';
import { checkServices, parseTime, petChoiceOf, professionalChoicesOf, serviceChoicesOf, slotGroupsOf, slotsNoteOf } from './schedule-new-choices';
import type { NewVisitCatalog, NewVisitFetched } from './schedule-new-data';

/** Serviços oferecidos com o preço pelo porte do pet; confere se cabem num agendamento. */
export function writeServices(s: ScheduleNewScope, catalog: NewVisitCatalog | undefined): void {
  if (!catalog) return;
  const choices = serviceChoicesOf(catalog, s.petInfo?.size ?? 'M');
  if (choices.map((c) => c.label).join() !== s.serviceChoices.map((c) => c.label).join()) s.serviceChoices = choices;
  const { services, error } = checkServices(catalog, s.services);
  if (services.length !== s.services.length) s.services = services;
  s.servicesError = error;
}

/** O tutor e os seus pets; tutor que não existe mais recomeça pelo tutor, pet que não é dele sai. */
export function writeCustomer(s: ScheduleNewScope, customer: NonNullable<NewVisitFetched['customer']>): void {
  s.customerInfo = customer.info;
  // a foto vem como caminho da API; a view recebe o endereço pronto
  s.pets = customer.pets.map((pet) => petChoiceOf(pet, apiUrl));
  if (!customer.info) {
    s.customer = undefined;
    s.pet = undefined;
  } else if (s.pet !== undefined && !s.pets.some((pet) => pet.id === s.pet)) {
    s.pet = undefined;
  }
}

/** A combo de profissionais dos horários, mantendo a escolha se ela ainda existe. */
export function writeProfessionals(s: ScheduleNewScope, slots: readonly FreeSlot[]): void {
  const choices = professionalChoicesOf(slots);
  const current = s.professionalChoices[s.professionalFilter]?.id;
  if (choices.map((c) => c.label).join() !== s.professionalChoices.map((c) => c.label).join()) s.professionalChoices = choices;
  s.professionalFilter = Math.max(
    0,
    choices.findIndex((c) => c.id === current),
  );
}

/** Os horários por profissional, com os filtros de profissional e de "a partir de". */
export function writeSlots(s: ScheduleNewScope, slots: readonly FreeSlot[]): void {
  const groups = slotGroupsOf(slots, s.professionalChoices[s.professionalFilter]?.id, parseTime(s.fromTime));
  s.slotGroups = groups;
  if (s.slotsNote === '' || !s.slotsLoading) s.slotsNote = slotsNoteOf(slots.length, groups.length);
}
