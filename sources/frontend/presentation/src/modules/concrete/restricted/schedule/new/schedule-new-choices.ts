/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Cálculos do assistente de novo agendamento, sem estado e sem API: até onde se pode ir, as escolhas de
 * serviço (preço pelo porte, uma equipe só), de pet e de tutor, e os horários livres agrupados por
 * profissional com os filtros. O presenter escreve o resultado no scope.
 */
import { t } from '../../../../../i18n/i18n';
import { formatMoney, formatPhone, type Service } from '../../../../../domain/index';
import type { CustomerHit, FreeSlot, PetHit } from '../schedule-query';
import { durationLabel, minutesOf, SERVICE_TEAMS, TEAM_LABELS } from '../schedule-time';
import { NEW_VISIT_STEPS } from './schedule-new.key';
import type { PetChoice, ServiceChoice, SlotGroup } from './schedule-new.scope';
import type { NewVisitCatalog } from './schedule-new-data';
import { SIZE_SHORT_LABELS } from '../../pets/pet-vocabulary';

/** "09:30", "0930" ou "930" em minutos; `undefined` se não for hora. */
export function parseTime(text: string): number | undefined {
  const digits = text.replace(/\D/g, '');
  if (digits.length < 3) return undefined;
  const value = digits.padStart(4, '0').slice(0, 4);
  const hours = Number(value.slice(0, 2));
  const minutes = Number(value.slice(2));
  return hours < 24 && minutes < 60 ? hours * 60 + minutes : undefined;
}

/** O que decide até onde o assistente vai. */
export interface ReachState {
  customer?: number | undefined;
  pet?: number | undefined;
  services: readonly number[];
  servicesError: string;
  start?: string | undefined;
  professional?: number | undefined;
}

/** Até onde se pode ir e o passo pedido, sem passar dele. */
export function reachOf(s: ReachState, step: number): { reachable: number; step: number } {
  let reachable = 1;
  if (s.customer) reachable = 2;
  if (reachable === 2 && s.pet) reachable = 3;
  if (reachable === 3 && s.services.length && !s.servicesError) reachable = 4;
  if (reachable === 4 && s.start && s.professional) reachable = 5;
  return { reachable, step: Math.max(1, Math.min(step, reachable, NEW_VISIT_STEPS)) };
}

/** Os serviços oferecidos, com o preço pelo porte do pet. */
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

/** Os serviços escolhidos que existem no catálogo e o aviso se pedem mais de uma equipe. */
export function checkServices(catalog: NewVisitCatalog, chosen: readonly number[]): { services: number[]; error: string } {
  const known = new Map(catalog.services.map((service) => [service.id, service]));
  const services = chosen.filter((id) => known.has(id));
  const teams = new Set(services.map((id) => SERVICE_TEAMS[known.get(id)!.category]));
  const error =
    teams.size > 1 ? t('schedule.new.oneTeam', { teams: [...teams].map((team) => TEAM_LABELS[team ?? ''] ?? team).join(t('schedule.team.and')) }) : '';
  return { services, error };
}

/** O pet como a lista do assistente o mostra (a foto vem como caminho da API; `url` a completa). */
export function petChoiceOf(pet: PetHit, url: (path: string) => string): PetChoice {
  return {
    ...pet,
    photoUrl: url(pet.photoUrl),
    title: `${pet.name} ${pet.sex === 'F' ? '♀' : '♂'}`,
    detail: [pet.speciesName, pet.breedName, pet.size && SIZE_SHORT_LABELS[pet.size]].filter(Boolean).join(' · '),
  };
}

/** A opção da combo de tutores: nome e o primeiro telefone (ou o CPF). */
export function customerOptionOf(c: CustomerHit): { id: number; label: string } {
  return { id: c.id, label: `${c.name} · ${c.phones[0] ? formatPhone(c.phones[0]) : c.cpf}` };
}

/** "Todos" e quem tem horário livre, na ordem em que aparecem. */
export function professionalChoicesOf(slots: readonly FreeSlot[]): { id: number | undefined; label: string }[] {
  const people = new Map<number, string>();
  for (const slot of slots) people.set(slot.professionalId, slot.professionalName);
  return [{ id: undefined as number | undefined, label: t('schedule.allProfessionals') }, ...[...people].map(([id, label]) => ({ id, label }))];
}

/** Os horários por profissional, com os filtros de profissional e de "a partir de" (minutos). */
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

/** O aviso sob os horários: nenhum livre, nenhum com os filtros, ou nada. */
export function slotsNoteOf(total: number, shown: number): string {
  return total === 0 ? t('schedule.new.noSlots') : shown === 0 ? t('schedule.new.noSlotsFiltered') : '';
}
