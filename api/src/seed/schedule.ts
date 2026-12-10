/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Serviços (40) e a agenda (~25 mil atendimentos: 6 meses atrás e 1 à frente), com a linha do tempo de
 * cada atendimento e as anotações de prontuário das consultas já feitas.
 */
import type { AnimalSize, Customer, MedicalNote, Pet, Service, Unit, User, Visit, VisitEvent, VisitStatus } from 'petshop-presentation/domain';
import { absMinutes, addDays, at, dateTimeOfAbs, dayNumber, minutesOf, weekday } from '../util/dates';
import type { Rng } from '../util/random';
import type { SeedContext } from './context';

/** Categorias de serviço (o "tipo" da agenda), com a cor na agenda. */
export const SERVICE_CATEGORIES: readonly { id: string; name: string; color: string }[] = [
  { id: 'banho', name: 'Banho', color: '#4f9bd9' },
  { id: 'tosa', name: 'Tosa', color: '#8c6bc8' },
  { id: 'banho_tosa', name: 'Banho e tosa', color: '#3bb3a0' },
  { id: 'estetica', name: 'Estética', color: '#e07bb0' },
  { id: 'consulta', name: 'Consulta', color: '#e0803a' },
  { id: 'vacina', name: 'Vacina', color: '#d9534f' },
  { id: 'hospedagem', name: 'Hospedagem', color: '#8aa83b' },
];

/** Perfil que atende cada categoria. */
export const CATEGORY_PROFILE: Record<string, User['profile']> = {
  banho: 'banho_tosa', tosa: 'banho_tosa', banho_tosa: 'banho_tosa', estetica: 'banho_tosa',
  consulta: 'veterinario', vacina: 'veterinario', hospedagem: 'recepcao',
};

type ServiceDef = readonly [category: string, name: string, minutes: number, priceP: number, factor: number];
const SERVICE_DEFS: readonly ServiceDef[] = [
  ['banho', 'Banho tradicional', 60, 4500, 1.35], ['banho', 'Banho pelo curto', 45, 4000, 1.3], ['banho', 'Banho pelo longo', 75, 5500, 1.4],
  ['banho', 'Banho medicamentoso', 60, 6500, 1.35], ['banho', 'Banho antipulgas', 60, 6000, 1.35], ['banho', 'Banho de ofurô', 75, 8000, 1.3],
  ['banho', 'Banho a seco (gatos)', 45, 5500, 1.2], ['banho', 'Banho hipoalergênico', 60, 6000, 1.35],
  ['tosa', 'Tosa higiênica', 30, 3500, 1.3], ['tosa', 'Tosa na máquina', 60, 6000, 1.4], ['tosa', 'Tosa na tesoura', 90, 8500, 1.4],
  ['tosa', 'Tosa da raça', 90, 9500, 1.45], ['tosa', 'Tosa bebê', 60, 6500, 1.35], ['tosa', 'Tosa de verão', 60, 6000, 1.4],
  ['tosa', 'Desembolo', 45, 5000, 1.4], ['tosa', 'Tosa de gatos (leão)', 60, 9000, 1.2],
  ['banho_tosa', 'Banho e tosa higiênica', 90, 7000, 1.35], ['banho_tosa', 'Banho e tosa na máquina', 105, 9500, 1.4],
  ['banho_tosa', 'Banho e tosa na tesoura', 120, 12000, 1.4], ['banho_tosa', 'Banho e tosa da raça', 120, 13500, 1.45],
  ['banho_tosa', 'Pacote mensal (4 banhos)', 60, 16000, 1.35], ['banho_tosa', 'Spa completo', 150, 18000, 1.35],
  ['estetica', 'Corte de unhas', 15, 2000, 1.2], ['estetica', 'Escovação dental', 20, 2500, 1.2], ['estetica', 'Hidratação de pelos', 30, 4000, 1.3],
  ['consulta', 'Consulta clínica', 30, 15000, 1], ['consulta', 'Retorno', 20, 0, 1], ['consulta', 'Consulta de emergência', 40, 25000, 1],
  ['consulta', 'Consulta dermatológica', 40, 22000, 1], ['consulta', 'Check-up anual', 40, 28000, 1.1], ['consulta', 'Consulta de animais silvestres', 40, 24000, 1],
  ['vacina', 'Vacina V10', 15, 12000, 1], ['vacina', 'Vacina antirrábica', 15, 8000, 1], ['vacina', 'Vacina V5 felina', 15, 14000, 1],
  ['vacina', 'Vacina gripe canina', 15, 11000, 1], ['vacina', 'Vacina giárdia', 15, 10000, 1], ['vacina', 'Vacina FeLV', 15, 15000, 1],
  ['hospedagem', 'Creche (diária)', 600, 7000, 1.25], ['hospedagem', 'Hotel (pernoite)', 600, 11000, 1.25], ['hospedagem', 'Day use com recreação', 360, 5500, 1.25],
];

/** Gera os serviços (ids 1 a 40). */
export function generateServices(): Service[] {
  return SERVICE_DEFS.map(([category, name, minutes, priceP, factor], index) => {
    const prices = {} as Record<AnimalSize, number>;
    (['P', 'M', 'G', 'GG'] as const).forEach((size, i) => (prices[size] = Math.round((priceP * factor ** i) / 100) * 100));
    return { id: index + 1, category, name, minutes, prices, color: SERVICE_CATEGORIES.find((c) => c.id === category)!.color };
  });
}

/** Unidade em que o profissional trabalha num dia (quem tem duas alterna). */
export function workUnitOf(user: User, date: string): number {
  return user.unitIds[dayNumber(date) % user.unitIds.length]!;
}

/** O dia está aberto na unidade? Devolve o horário em minutos, ou `undefined`. */
export function openHours(unit: Unit, date: string): [number, number] | undefined {
  if (unit.holidays.includes(date)) return undefined;
  const hours = unit.hours[weekday(date)];
  return hours ? [minutesOf(hours[0]), minutesOf(hours[1])] : undefined;
}

const NOTES = [
  'Tutor pediu cuidado com as orelhas.', 'Pet agitado com secador.', 'Usar shampoo hipoalergênico.', 'Primeira visita.',
  'Trazer carteira de vacinação.', 'Levar e buscar (táxi dog).', '', '', '', '', '', '',
];

/** Gera os atendimentos e as anotações de prontuário das consultas feitas. */
export function generateVisits(
  ctx: SeedContext,
  units: readonly Unit[],
  users: readonly User[],
  services: readonly Service[],
  customers: readonly Customer[],
  pets: readonly Pet[],
): { visits: Visit[]; notes: MedicalNote[] } {
  const rng = ctx.rng('agenda');
  const byCategory = new Map<string, Service[]>();
  for (const s of services) byCategory.set(s.category, [...(byCategory.get(s.category) ?? []), s]);
  const unitOfCustomer = new Map(customers.map((c) => [c.id, c.unitId]));
  // pets por unidade (do tutor), separados para quem atende: banho e tosa só cães e gatos
  const petsByUnit = new Map<number, { groom: Pet[]; any: Pet[] }>();
  for (const unit of units) petsByUnit.set(unit.id, { groom: [], any: [] });
  for (const pet of pets) {
    const pool = petsByUnit.get(unitOfCustomer.get(pet.customerId)!)!;
    pool.any.push(pet);
    if (pet.speciesId === 'cao' || pet.speciesId === 'gato') pool.groom.push(pet);
  }
  const reception = (unitId: number) => users.find((u) => u.profile === 'recepcao' && u.unitIds.includes(unitId)) ?? users[0]!;
  const nowAbs = absMinutes(ctx.now);
  const anchorDay = dayNumber(ctx.anchor);
  const visits: Visit[] = [];
  const notes: MedicalNote[] = [];

  const push = (unit: Unit, pet: Pet, chosen: Service[], professional: User, start: number, end: number) => {
    const startIso = dateTimeOfAbs(start);
    const endIso = dateTimeOfAbs(end);
    const desk = reception(unit.id);
    const status = statusOf(rng, start, end, nowAbs);
    const events: VisitEvent[] = [];
    const booked = start - rng.int(1, 20) * 1440 - rng.int(0, 600);
    events.push({ at: dateTimeOfAbs(Math.min(booked, nowAbs - 60)), status: 'agendado', userId: desk.id, note: '' });
    if (status === 'cancelado') {
      events.push({ at: dateTimeOfAbs(Math.min(start - rng.int(60, 2000), nowAbs - 30)), status: 'cancelado', userId: desk.id, note: 'Cancelado pelo tutor.' });
    } else {
      const flow: VisitStatus[] = ['confirmado', 'em_atendimento', 'pronto', 'entregue'];
      const times = [start - 1440 + rng.int(0, 240), start, end, end + rng.int(10, 40)];
      const last = flow.indexOf(status);
      for (let i = 0; i <= last; i++) {
        const who = flow[i] === 'em_atendimento' || flow[i] === 'pronto' ? professional.id : desk.id;
        events.push({ at: dateTimeOfAbs(Math.min(times[i]!, nowAbs)), status: flow[i]!, userId: who, note: '' });
      }
    }
    const visit: Visit = {
      id: visits.length + 1,
      unitId: unit.id,
      petId: pet.id,
      serviceIds: chosen.map((s) => s.id),
      professionalId: professional.id,
      start: startIso,
      end: endIso,
      status,
      notes: rng.pick(NOTES),
      events,
    };
    visits.push(visit);
    if (chosen[0]!.category === 'consulta' && (status === 'entregue' || status === 'pronto')) notes.push(noteOf(rng, notes.length + 1, visit, pet));
  };

  for (let day = dayNumber(ctx.first); day <= dayNumber(ctx.last); day++) {
    const date = addDays(ctx.anchor, day - anchorDay);
    const distance = day - anchorDay;
    // passado cheio; futuro rareia com a distância
    const fill = distance <= 0 ? 0.93 : Math.max(0.2, 0.85 - distance * 0.02);
    for (const unit of units) {
      const hours = openHours(unit, date);
      if (!hours) continue;
      const [open, close] = hours;
      const pool = petsByUnit.get(unit.id)!;
      const base = day * 1440;
      for (const user of users) {
        if (user.profile !== 'veterinario' && user.profile !== 'banho_tosa') continue;
        if (!user.unitIds.includes(unit.id) || workUnitOf(user, date) !== unit.id) continue;
        let t = open + rng.pick([0, 0, 15, 30]);
        while (t < close) {
          const vet = user.profile === 'veterinario';
          const category = vet ? rng.weighted([['consulta', 70], ['vacina', 30]] as const) : rng.weighted([['banho', 40], ['banho_tosa', 30], ['tosa', 15], ['estetica', 15]] as const);
          const main = rng.pick(byCategory.get(category)!);
          const chosen = [main];
          if (!vet && category !== 'estetica' && rng.chance(0.25)) chosen.push(rng.pick(byCategory.get('estetica')!));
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
      // hospedagem e creche: o dia todo, a cargo da recepção (não ocupam agenda de profissional)
      const desk = reception(unit.id);
      const boarders = rng.int(distance <= 0 ? 1 : 0, distance <= 0 ? 7 : 3);
      for (let i = 0; i < boarders; i++) {
        const service = rng.pick(byCategory.get('hospedagem')!);
        const start = open + rng.pick([0, 30, 60]);
        push(unit, rng.pick(pool.groom), [service], desk, base + start, base + Math.min(close, start + service.minutes));
      }
    }
  }
  return { visits, notes };
}

function statusOf(rng: Rng, start: number, end: number, now: number): VisitStatus {
  if (end <= now) {
    if (rng.chance(0.06)) return 'cancelado';
    return now - end < 60 ? 'pronto' : 'entregue';
  }
  if (start <= now) return 'em_atendimento';
  if (rng.chance(0.03)) return 'cancelado';
  return start - now < 2 * 1440 && rng.chance(0.65) ? 'confirmado' : 'agendado';
}

const COMPLAINTS = ['coceira', 'falta de apetite', 'vômito', 'diarreia', 'tosse', 'otite', 'claudicação', 'check-up de rotina', 'queda de pelos', 'feridas na pele'];
const CONDUCTS = ['Prescrito antialérgico por 7 dias.', 'Solicitado hemograma completo.', 'Limpeza auricular e gotas otológicas.', 'Dieta leve por 3 dias.', 'Sem alterações; manter rotina.', 'Agendado retorno em 15 dias.', 'Indicado banho medicamentoso semanal.'];

function noteOf(rng: Rng, id: number, visit: Visit, pet: Pet): MedicalNote {
  const complaint = rng.pick(COMPLAINTS);
  const weight = pet.weights.at(-1);
  const temperature = (37.8 + rng.next() * 1.6).toFixed(1).replace('.', ',');
  const html =
    `<p><strong>Queixa:</strong> ${complaint}.</p>` +
    `<p><strong>Exame físico:</strong> temperatura ${temperature} °C${weight ? `, peso ${(weight.grams / 1000).toFixed(1).replace('.', ',')} kg` : ''}; mucosas normocoradas.</p>` +
    `<p><strong>Conduta:</strong> ${rng.pick(CONDUCTS)}</p>`;
  return { id, petId: pet.id, date: visit.start, vetId: visit.professionalId, html, attachmentIds: [] };
}

/** Atendimento acaba depois do horário? (Usado pela agenda ao mover.) */
export function endOf(start: string, minutes: number): string {
  return dateTimeOfAbs(absMinutes(start) + minutes);
}

