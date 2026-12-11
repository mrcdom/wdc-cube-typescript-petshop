/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Services (40) and the schedule (~25 thousand visits: 6 months back and 1 ahead), with the timeline of
 * each visit and the medical notes of the consultations already done.
 */
import type { AnimalSize, Customer, Pet, Service, Unit, User, Visit, VisitStatus } from 'petshop-shared-api';
import { absMinutes, addDays, at, dateTimeOfAbs, dayNumber, minutesOf, weekday } from '../util/dates';
import type { Rng } from '../util/random';
import type { Locale } from '../locale';
import type { Collections } from '../data/schema';
import type { SeedContext } from './context';
import { columns, compose, type Text, tx } from './text';

/** Service categories (the schedule's "type"), with their color on the schedule. */
export const SERVICE_CATEGORIES: readonly { id: string; name: Text; color: string }[] = [
  { id: 'bath', name: tx('Bath', 'Banho', 'Bagno'), color: '#4f9bd9' },
  { id: 'grooming', name: tx('Grooming', 'Tosa', 'Toelettatura'), color: '#8c6bc8' },
  { id: 'bath_grooming', name: tx('Bath and grooming', 'Banho e tosa', 'Bagno e toelettatura'), color: '#3bb3a0' },
  { id: 'beauty_care', name: tx('Beauty care', 'Estética', 'Estetica'), color: '#e07bb0' },
  { id: 'consultation', name: tx('Consultation', 'Consulta', 'Visita'), color: '#e0803a' },
  { id: 'vaccination', name: tx('Vaccine', 'Vacina', 'Vaccino'), color: '#d9534f' },
  { id: 'boarding', name: tx('Boarding', 'Hospedagem', 'Pensione'), color: '#8aa83b' },
];

const LANG: Record<Locale, keyof Text> = { 'en-US': 'en', 'pt-BR': 'pt', 'it-IT': 'it' };

/** The service categories with the name in the request's language. */
export function serviceCategories(locale: Locale): { id: string; name: string; color: string }[] {
  return SERVICE_CATEGORIES.map((c) => ({ id: c.id, name: c.name[LANG[locale]], color: c.color }));
}

/** Profile that handles each category. */
export const CATEGORY_PROFILE: Record<string, User['profile']> = {
  bath: 'groomer',
  grooming: 'groomer',
  bath_grooming: 'groomer',
  beauty_care: 'groomer',
  consultation: 'veterinarian',
  vaccination: 'veterinarian',
  boarding: 'receptionist',
};

type ServiceDef = readonly [category: string, name: Text, minutes: number, priceS: number, factor: number];
const SERVICE_DEFS: readonly ServiceDef[] = [
  ['bath', tx('Standard bath', 'Banho tradicional', 'Bagno tradizionale'), 60, 4500, 1.35],
  ['bath', tx('Short-coat bath', 'Banho pelo curto', 'Bagno pelo corto'), 45, 4000, 1.3],
  ['bath', tx('Long-coat bath', 'Banho pelo longo', 'Bagno pelo lungo'), 75, 5500, 1.4],
  ['bath', tx('Medicated bath', 'Banho medicamentoso', 'Bagno medicato'), 60, 6500, 1.35],
  ['bath', tx('Flea bath', 'Banho antipulgas', 'Bagno antipulci'), 60, 6000, 1.35],
  ['bath', tx('Soaking tub bath', 'Banho de ofurô', 'Bagno in vasca ofurô'), 75, 8000, 1.3],
  ['bath', tx('Dry bath (cats)', 'Banho a seco (gatos)', 'Bagno a secco (gatti)'), 45, 5500, 1.2],
  ['bath', tx('Hypoallergenic bath', 'Banho hipoalergênico', 'Bagno ipoallergenico'), 60, 6000, 1.35],
  ['grooming', tx('Sanitary trim', 'Tosa higiênica', 'Tosatura igienica'), 30, 3500, 1.3],
  ['grooming', tx('Clipper cut', 'Tosa na máquina', 'Tosatura a macchinetta'), 60, 6000, 1.4],
  ['grooming', tx('Scissor cut', 'Tosa na tesoura', 'Tosatura a forbice'), 90, 8500, 1.4],
  ['grooming', tx('Breed-standard cut', 'Tosa da raça', 'Toelettatura di razza'), 90, 9500, 1.45],
  ['grooming', tx('Puppy cut', 'Tosa bebê', 'Taglio cucciolo'), 60, 6500, 1.35],
  ['grooming', tx('Summer cut', 'Tosa de verão', 'Tosatura estiva'), 60, 6000, 1.4],
  ['grooming', tx('Dematting', 'Desembolo', 'Rimozione nodi'), 45, 5000, 1.4],
  ['grooming', tx('Lion cut (cats)', 'Tosa de gatos (leão)', 'Taglio leone (gatti)'), 60, 9000, 1.2],
  ['bath_grooming', tx('Bath and sanitary trim', 'Banho e tosa higiênica', 'Bagno e tosatura igienica'), 90, 7000, 1.35],
  ['bath_grooming', tx('Bath and clipper cut', 'Banho e tosa na máquina', 'Bagno e tosatura a macchinetta'), 105, 9500, 1.4],
  ['bath_grooming', tx('Bath and scissor cut', 'Banho e tosa na tesoura', 'Bagno e tosatura a forbice'), 120, 12000, 1.4],
  ['bath_grooming', tx('Bath and breed-standard cut', 'Banho e tosa da raça', 'Bagno e toelettatura di razza'), 120, 13500, 1.45],
  ['bath_grooming', tx('Monthly package (4 baths)', 'Pacote mensal (4 banhos)', 'Pacchetto mensile (4 bagni)'), 60, 16000, 1.35],
  ['bath_grooming', tx('Full spa', 'Spa completo', 'Spa completa'), 150, 18000, 1.35],
  ['beauty_care', tx('Nail trim', 'Corte de unhas', 'Taglio unghie'), 15, 2000, 1.2],
  ['beauty_care', tx('Teeth brushing', 'Escovação dental', 'Pulizia dei denti'), 20, 2500, 1.2],
  ['beauty_care', tx('Coat conditioning', 'Hidratação de pelos', 'Trattamento idratante del pelo'), 30, 4000, 1.3],
  ['consultation', tx('Wellness exam', 'Consulta clínica', 'Visita clinica'), 30, 15000, 1],
  ['consultation', tx('Follow-up visit', 'Retorno', 'Controllo'), 20, 0, 1],
  ['consultation', tx('Emergency visit', 'Consulta de emergência', "Visita d'urgenza"), 40, 25000, 1],
  ['consultation', tx('Dermatology consultation', 'Consulta dermatológica', 'Visita dermatologica'), 40, 22000, 1],
  ['consultation', tx('Annual checkup', 'Check-up anual', 'Check-up annuale'), 40, 28000, 1.1],
  ['consultation', tx('Exotic animal consultation', 'Consulta de animais silvestres', 'Visita animali esotici'), 40, 24000, 1],
  ['vaccination', tx('DHPP+L vaccine (V10)', 'Vacina V10', 'Vaccino V10'), 15, 12000, 1],
  ['vaccination', tx('Rabies vaccine', 'Vacina antirrábica', 'Vaccino antirabbico'), 15, 8000, 1],
  ['vaccination', tx('Feline FVRCP vaccine (V5)', 'Vacina V5 felina', 'Vaccino felino V5'), 15, 14000, 1],
  ['vaccination', tx('Canine flu vaccine', 'Vacina gripe canina', 'Vaccino influenza canina'), 15, 11000, 1],
  ['vaccination', tx('Giardia vaccine', 'Vacina giárdia', 'Vaccino giardia'), 15, 10000, 1],
  ['vaccination', tx('FeLV vaccine', 'Vacina FeLV', 'Vaccino FeLV'), 15, 15000, 1],
  ['boarding', tx('Daycare (day)', 'Creche (diária)', 'Asilo diurno (giornata)'), 600, 7000, 1.25],
  ['boarding', tx('Hotel (overnight)', 'Hotel (pernoite)', 'Hotel (pernottamento)'), 600, 11000, 1.25],
  ['boarding', tx('Day pass with playtime', 'Day use com recreação', 'Day use con attività ricreative'), 360, 5500, 1.25],
];

/** Generates the services (ids 1 to 40). */
export function generateServices(): Collections['services'][] {
  return SERVICE_DEFS.map(([category, name, minutes, priceS, factor], index) => {
    const prices = {} as Record<AnimalSize, number>;
    (['S', 'M', 'L', 'XL'] as const).forEach((size, i) => (prices[size] = Math.round((priceS * factor ** i) / 100) * 100));
    return { id: index + 1, category, ...columns('name', name), minutes, prices, color: SERVICE_CATEGORIES.find((c) => c.id === category)!.color };
  });
}

/** Unit where the professional works on a given day (those with two alternate). */
export function workUnitOf(user: User, date: string): number {
  return user.unitIds[dayNumber(date) % user.unitIds.length]!;
}

/** Is the unit open on that day? Returns the opening hours in minutes, or `undefined`. */
export function openHours(unit: Unit, date: string): [number, number] | undefined {
  if (unit.holidays.includes(date)) return undefined;
  const hours = unit.hours[weekday(date)];
  return hours ? [minutesOf(hours[0]), minutesOf(hours[1])] : undefined;
}

const EMPTY = tx('', '', '');
const NOTES: readonly Text[] = [
  tx('Owner asked us to be careful with the ears.', 'Tutor pediu cuidado com as orelhas.', 'Il proprietario chiede attenzione alle orecchie.'),
  tx('Pet gets nervous with the dryer.', 'Pet agitado com secador.', 'Animale agitato con il phon.'),
  tx('Use hypoallergenic shampoo.', 'Usar shampoo hipoalergênico.', 'Usare shampoo ipoallergenico.'),
  tx('First visit.', 'Primeira visita.', 'Prima visita.'),
  tx('Bring vaccination record.', 'Trazer carteira de vacinação.', 'Portare il libretto delle vaccinazioni.'),
  tx('Pick-up and drop-off (pet taxi).', 'Levar e buscar (táxi dog).', 'Ritiro e consegna (taxi per animali).'),
  EMPTY,
  EMPTY,
  EMPTY,
  EMPTY,
  EMPTY,
  EMPTY,
];

const CANCELLED_BY_OWNER = tx('Cancelled by the owner.', 'Cancelado pelo tutor.', 'Annullato dal proprietario.');

/** Generates the visits and the medical notes of the consultations done. */
export function generateVisits(
  ctx: SeedContext,
  units: readonly Unit[],
  users: readonly User[],
  services: readonly Service[],
  customers: readonly Customer[],
  pets: readonly Pet[],
): { visits: Collections['visits'][]; notes: Collections['medical_notes'][] } {
  const rng = ctx.rng('agenda');
  const byCategory = new Map<string, Service[]>();
  for (const s of services) byCategory.set(s.category, [...(byCategory.get(s.category) ?? []), s]);
  const unitOfCustomer = new Map(customers.map((c) => [c.id, c.unitId]));
  // pets per unit (the customer's), split by who serves them: bath and grooming only dogs and cats
  const petsByUnit = new Map<number, { groom: Pet[]; any: Pet[] }>();
  for (const unit of units) petsByUnit.set(unit.id, { groom: [], any: [] });
  for (const pet of pets) {
    const pool = petsByUnit.get(unitOfCustomer.get(pet.customerId)!)!;
    pool.any.push(pet);
    if (pet.speciesId === 'dog' || pet.speciesId === 'cat') pool.groom.push(pet);
  }
  const reception = (unitId: number) => users.find((u) => u.profile === 'receptionist' && u.unitIds.includes(unitId)) ?? users[0]!;
  const nowAbs = absMinutes(ctx.now);
  const anchorDay = dayNumber(ctx.anchor);
  const visits: Collections['visits'][] = [];
  const notes: Collections['medical_notes'][] = [];

  const push = (unit: Unit, pet: Pet, chosen: Service[], professional: User, start: number, end: number) => {
    const startIso = dateTimeOfAbs(start);
    const endIso = dateTimeOfAbs(end);
    const desk = reception(unit.id);
    const status = statusOf(rng, start, end, nowAbs);
    const events: Collections['visits']['events'] = [];
    const booked = start - rng.int(1, 20) * 1440 - rng.int(0, 600);
    events.push({ at: dateTimeOfAbs(Math.min(booked, nowAbs - 60)), status: 'scheduled', userId: desk.id, ...columns('note', EMPTY) });
    if (status === 'cancelled') {
      events.push({
        at: dateTimeOfAbs(Math.min(start - rng.int(60, 2000), nowAbs - 30)),
        status: 'cancelled',
        userId: desk.id,
        ...columns('note', CANCELLED_BY_OWNER),
      });
    } else {
      const flow: VisitStatus[] = ['confirmed', 'in_progress', 'ready', 'picked_up'];
      const times = [start - 1440 + rng.int(0, 240), start, end, end + rng.int(10, 40)];
      const last = flow.indexOf(status);
      for (let i = 0; i <= last; i++) {
        const who = flow[i] === 'in_progress' || flow[i] === 'ready' ? professional.id : desk.id;
        events.push({ at: dateTimeOfAbs(Math.min(times[i]!, nowAbs)), status: flow[i]!, userId: who, ...columns('note', EMPTY) });
      }
    }
    const visit: Collections['visits'] = {
      id: visits.length + 1,
      unitId: unit.id,
      petId: pet.id,
      serviceIds: chosen.map((s) => s.id),
      professionalId: professional.id,
      start: startIso,
      end: endIso,
      status,
      ...columns('notes', rng.pick(NOTES)),
      events,
    };
    visits.push(visit);
    if (chosen[0]!.category === 'consultation' && (status === 'picked_up' || status === 'ready')) notes.push(noteOf(rng, notes.length + 1, visit, pet));
  };

  for (let day = dayNumber(ctx.first); day <= dayNumber(ctx.last); day++) {
    const date = addDays(ctx.anchor, day - anchorDay);
    const distance = day - anchorDay;
    // past is full; the future thins out with distance
    const fill = distance <= 0 ? 0.93 : Math.max(0.2, 0.85 - distance * 0.02);
    for (const unit of units) {
      const hours = openHours(unit, date);
      if (!hours) continue;
      const [open, close] = hours;
      const pool = petsByUnit.get(unit.id)!;
      const base = day * 1440;
      for (const user of users) {
        if (user.profile !== 'veterinarian' && user.profile !== 'groomer') continue;
        if (!user.unitIds.includes(unit.id) || workUnitOf(user, date) !== unit.id) continue;
        let t = open + rng.pick([0, 0, 15, 30]);
        while (t < close) {
          const vet = user.profile === 'veterinarian';
          const category = vet
            ? rng.weighted([
                ['consultation', 70],
                ['vaccination', 30],
              ] as const)
            : rng.weighted([
                ['bath', 40],
                ['bath_grooming', 30],
                ['grooming', 15],
                ['beauty_care', 15],
              ] as const);
          const main = rng.pick(byCategory.get(category)!);
          const chosen = [main];
          if (!vet && category !== 'beauty_care' && rng.chance(0.25)) chosen.push(rng.pick(byCategory.get('beauty_care')!));
          const minutes = chosen.reduce((sum, s) => sum + s.minutes, 0);
          if (t + minutes > close) break;
          if (rng.chance(fill)) {
            const pet = rng.pick(vet ? pool.any : pool.groom);
            push(unit, pet, chosen, user, base + t, base + t + minutes);
            t += minutes + rng.pick([0, 0, 0, 15]);
          } else {
            t += rng.pick([15, 30, 45]);
          }
        }
      }
      // boarding and daycare: all day, handled by the receptionist (they do not take up a professional's schedule)
      const desk = reception(unit.id);
      const boarders = rng.int(distance <= 0 ? 1 : 0, distance <= 0 ? 7 : 3);
      for (let i = 0; i < boarders; i++) {
        const service = rng.pick(byCategory.get('boarding')!);
        const start = open + rng.pick([0, 30, 60]);
        push(unit, rng.pick(pool.groom), [service], desk, base + start, base + Math.min(close, start + service.minutes));
      }
    }
  }
  return { visits, notes };
}

function statusOf(rng: Rng, start: number, end: number, now: number): VisitStatus {
  if (end <= now) {
    if (rng.chance(0.06)) return 'cancelled';
    return now - end < 60 ? 'ready' : 'picked_up';
  }
  if (start <= now) return 'in_progress';
  if (rng.chance(0.03)) return 'cancelled';
  return start - now < 2 * 1440 && rng.chance(0.65) ? 'confirmed' : 'scheduled';
}

const COMPLAINTS: readonly Text[] = [
  tx('itching', 'coceira', 'prurito'),
  tx('loss of appetite', 'falta de apetite', 'inappetenza'),
  tx('vomiting', 'vômito', 'vomito'),
  tx('diarrhea', 'diarreia', 'diarrea'),
  tx('cough', 'tosse', 'tosse'),
  tx('ear infection', 'otite', 'otite'),
  tx('limping', 'claudicação', 'zoppia'),
  tx('routine checkup', 'check-up de rotina', 'check-up di routine'),
  tx('hair loss', 'queda de pelos', 'perdita di pelo'),
  tx('skin sores', 'feridas na pele', 'ferite sulla pelle'),
];
const CONDUCTS: readonly Text[] = [
  tx('Antihistamine prescribed for 7 days.', 'Prescrito antialérgico por 7 dias.', 'Prescritto antistaminico per 7 giorni.'),
  tx('Complete blood count ordered.', 'Solicitado hemograma completo.', 'Richiesto emocromo completo.'),
  tx('Ear cleaning and ear drops.', 'Limpeza auricular e gotas otológicas.', 'Pulizia auricolare e gocce otologiche.'),
  tx('Bland diet for 3 days.', 'Dieta leve por 3 dias.', 'Dieta leggera per 3 giorni.'),
  tx('No abnormalities; keep routine.', 'Sem alterações; manter rotina.', 'Nessuna alterazione; mantenere la routine.'),
  tx('Follow-up scheduled in 15 days.', 'Agendado retorno em 15 dias.', 'Controllo fissato tra 15 giorni.'),
  tx('Weekly medicated bath recommended.', 'Indicado banho medicamentoso semanal.', 'Consigliato bagno medicato settimanale.'),
];
const NOTE_LABELS = {
  complaint: tx('Complaint', 'Queixa', 'Motivo della visita'),
  exam: tx('Physical exam', 'Exame físico', 'Esame obiettivo'),
  temperature: tx('temperature', 'temperatura', 'temperatura'),
  weight: tx('weight', 'weight', 'weight'),
  mucosa: tx('mucous membranes pink', 'mucosas normocoradas', 'mucose rosee'),
  conduct: tx('Plan', 'Conduta', 'Terapia'),
};

function noteOf(rng: Rng, id: number, visit: Visit, pet: Pet): Collections['medical_notes'] {
  const complaint = rng.pick(COMPLAINTS);
  const weight = pet.weights.at(-1);
  const celsius = 37.8 + rng.next() * 1.6;
  const conduct = rng.pick(CONDUCTS);
  // decimal comma in pt and it; decimal point in English
  const num = (l: keyof Text, n: number) => (l === 'en' ? n.toFixed(1) : n.toFixed(1).replace('.', ','));
  const L = NOTE_LABELS;
  const html = compose(
    (l) =>
      `<p><strong>${L.complaint[l]}:</strong> ${complaint[l]}.</p>` +
      `<p><strong>${L.exam[l]}:</strong> ${L.temperature[l]} ${num(l, celsius)} °C${weight ? `, ${L.weight[l]} ${num(l, weight.grams / 1000)} kg` : ''}; ${L.mucosa[l]}.</p>` +
      `<p><strong>${L.conduct[l]}:</strong> ${conduct[l]}</p>`,
  );
  return { id, petId: pet.id, date: visit.start, vetId: visit.professionalId, ...columns('html', html), attachmentIds: [] };
}

/** End of a visit from its start and duration. (Used by the schedule when moving.) */
export function endOf(start: string, minutes: number): string {
  return dateTimeOfAbs(absMinutes(start) + minutes);
}
