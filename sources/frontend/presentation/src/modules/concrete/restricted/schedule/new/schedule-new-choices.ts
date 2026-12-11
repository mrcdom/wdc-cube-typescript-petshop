/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Calculations of the new booking wizard, with no state and no API: how far one can go, the choices of
 * service (price by size, a single team), pet and customer, and the free times grouped by
 * professional with the filters. The presenter writes the result to the scope.
 */
import { t } from '../../../../../i18n/i18n';
import { formatMoney, formatPhone, type Service } from '../../../../../domain/index';
import type { CustomerHit, FreeSlot, PetHit } from '../schedule-query';
import { durationLabel, minutesOf, SERVICE_TEAMS, TEAM_LABELS } from '../schedule-time';
import { NEW_VISIT_STEPS } from './schedule-new.key';
import type { PetChoice, ServiceChoice, SlotGroup } from './schedule-new.scope';
import type { NewVisitCatalog } from './schedule-new-data';
import { SIZE_SHORT_LABELS } from '../../pets/pet-vocabulary';

/** "09:30", "0930" or "930" in minutes; `undefined` if it is not a time. */
export function parseTime(text: string): number | undefined {
  const digits = text.replace(/\D/g, '');
  if (digits.length < 3) return undefined;
  const value = digits.padStart(4, '0').slice(0, 4);
  const hours = Number(value.slice(0, 2));
  const minutes = Number(value.slice(2));
  return hours < 24 && minutes < 60 ? hours * 60 + minutes : undefined;
}

/** What decides how far the wizard goes. */
export interface ReachState {
  customer?: number | undefined;
  pet?: number | undefined;
  services: readonly number[];
  servicesError: string;
  start?: string | undefined;
  professional?: number | undefined;
}

/** How far one can go and the requested step, without going past it. */
export function reachOf(s: ReachState, step: number): { reachable: number; step: number } {
  let reachable = 1;
  if (s.customer) reachable = 2;
  if (reachable === 2 && s.pet) reachable = 3;
  if (reachable === 3 && s.services.length && !s.servicesError) reachable = 4;
  if (reachable === 4 && s.start && s.professional) reachable = 5;
  return { reachable, step: Math.max(1, Math.min(step, reachable, NEW_VISIT_STEPS)) };
}

/** The services offered, with the price by the pet's size. */
export function serviceChoicesOf(catalog: NewVisitCatalog, size: keyof Service['prices']): ServiceChoice[] {
  const categories = new Map(catalog.categories.map((c) => [c.id, c.name]));
  return catalog.services.map((service) => ({
    id: service.id,
    name: service.name,
    categoryName: categories.get(service.category) ?? service.category,
    minutes: service.minutes,
    price: service.prices[size],
    label: `${service.name} · ${durationLabel(service.minutes)} · ${formatMoney(service.prices[size])}`,
  }));
}

/** The chosen services that exist in the catalog and the notice if they need more than one team. */
export function checkServices(catalog: NewVisitCatalog, chosen: readonly number[]): { services: number[]; error: string } {
  const known = new Map(catalog.services.map((service) => [service.id, service]));
  const services = chosen.filter((id) => known.has(id));
  const teams = new Set(services.map((id) => SERVICE_TEAMS[known.get(id)!.category]));
  const error =
    teams.size > 1 ? t('schedule.new.oneTeam', { teams: [...teams].map((team) => TEAM_LABELS[team ?? ''] ?? team).join(t('schedule.team.and')) }) : '';
  return { services, error };
}

/** The pet as the wizard's list shows it (the photo comes as an API path; `url` completes it). */
export function petChoiceOf(pet: PetHit, url: (path: string) => string): PetChoice {
  return {
    ...pet,
    photoUrl: url(pet.photoUrl),
    title: `${pet.name} ${pet.sex === 'F' ? '♀' : '♂'}`,
    detail: [pet.speciesName, pet.breedName, pet.size && SIZE_SHORT_LABELS[pet.size]].filter(Boolean).join(' · '),
  };
}

/** The option of the customers combo: name and the first phone (or the CPF). */
export function customerOptionOf(c: CustomerHit): { id: number; label: string } {
  return { id: c.id, label: `${c.name} · ${c.phones[0] ? formatPhone(c.phones[0]) : c.cpf}` };
}

/** "All" and whoever has a free time, in the order they appear. */
export function professionalChoicesOf(slots: readonly FreeSlot[]): { id: number | undefined; label: string }[] {
  const people = new Map<number, string>();
  for (const slot of slots) people.set(slot.professionalId, slot.professionalName);
  return [{ id: undefined as number | undefined, label: t('schedule.allProfessionals') }, ...[...people].map(([id, label]) => ({ id, label }))];
}

/** The times per professional, with the professional and "from" (minutes) filters. */
export function slotGroupsOf(slots: readonly FreeSlot[], who: number | undefined, from: number | undefined): SlotGroup[] {
  const groups = new Map<number, SlotGroup>();
  for (const slot of slots) {
    if (who !== undefined && slot.professionalId !== who) continue;
    if (from !== undefined && minutesOf(slot.start) < from) continue;
    let group = groups.get(slot.professionalId);
    if (!group)
      groups.set(slot.professionalId, (group = { professionalId: slot.professionalId, professionalName: slot.professionalName, slots: [], label: '' }));
    group.slots.push({ start: slot.start, label: slot.start.slice(11, 16) });
  }
  for (const group of groups.values()) {
    const count = group.slots.length;
    group.label = `${group.professionalName} · ${t('schedule.new.slots', { count })}`;
  }
  return [...groups.values()];
}

/** The notice under the times: none free, none with the filters, or nothing. */
export function slotsNoteOf(total: number, shown: number): string {
  return total === 0 ? t('schedule.new.noSlots') : shown === 0 ? t('schedule.new.noSlotsFiltered') : '';
}
