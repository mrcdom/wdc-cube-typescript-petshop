/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Vocabulário da agenda: datas sem fuso (aritmética de dias em UTC, como a API), rótulos de leitura,
 * situações e as transições permitidas, e a distribuição dos cartões em faixas. Tudo puro, testado
 * sem navegador; as telas da agenda e os diálogos leem daqui (regra 13).
 */
import { localIsoDate, type VisitStatus } from '../../../../domain/index';
import { Clock } from '../../../../infra/index';

const DAY = 86_400_000;

/** Granularidade da agenda, em minutos (soltar um cartão encaixa nela). */
export const SLOT_MINUTES = 15;

/** Dias desde 1970-01-01 de uma data ISO. */
export function dayNumber(iso: string): number {
  return Math.round(Date.parse(`${iso.slice(0, 10)}T00:00:00Z`) / DAY);
}

/** Data ISO de um número de dias desde 1970-01-01. */
export function isoOfDay(day: number): string {
  return new Date(day * DAY).toISOString().slice(0, 10);
}

/** Soma dias a uma data ISO. */
export function addDays(iso: string, days: number): string {
  return isoOfDay(dayNumber(iso) + days);
}

/** Dia da semana (0 = domingo). */
export function weekday(iso: string): number {
  return (dayNumber(iso) + 4) % 7;
}

/** Segunda-feira da semana da data (a semana da agenda vai de segunda a domingo). */
export function weekStart(iso: string): string {
  return addDays(iso, -((weekday(iso) + 6) % 7));
}

/** Os 7 dias da semana da data, de segunda a domingo. */
export function weekDays(iso: string): string[] {
  const first = weekStart(iso);
  return Array.from({ length: 7 }, (_, i) => addDays(first, i));
}

/** Minutos desde a meia-noite de `HH:MM` ou de uma data e hora ISO. */
export function minutesOf(time: string): number {
  const match = /(\d{2}):(\d{2})$/.exec(time.length > 5 ? time.slice(11, 16) : time);
  return match ? Number(match[1]) * 60 + Number(match[2]) : 0;
}

/** `HH:MM` de minutos desde a meia-noite. */
export function timeOf(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

/** Data e hora ISO de uma data e minutos desde a meia-noite. */
export function dateTimeAt(date: string, minutes: number): string {
  return `${date}T${timeOf(minutes)}`;
}

/** Encaixa os minutos na granularidade da agenda (no encaixe mais próximo). */
export function snapMinutes(minutes: number, step = SLOT_MINUTES): number {
  return Math.round(minutes / step) * step;
}

/** Data local (ISO) de um instante; sem ele, hoje pelo relógio da aplicação. */
export function localDate(date: Date = Clock.INSTANCE.now()): string {
  return localIsoDate(date);
}

/** Data ISO de um `Date` dos widgets (data local). */
export function isoOfLocal(date: Date): string {
  return localDate(date);
}

/** `Date` local (meia-noite) de uma data ISO, para os widgets de data. */
export function localOfIso(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number) as [number, number, number];
  return new Date(y, m - 1, d);
}

const WEEKDAYS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'] as const;
const WEEKDAYS_SHORT = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'] as const;
const MONTHS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'] as const;

const parts = (iso: string) => iso.slice(0, 10).split('-').map(Number) as [number, number, number];

/** "sexta-feira, 4 de dezembro de 2026". */
export function longDateLabel(iso: string): string {
  const [y, m, d] = parts(iso);
  const day = weekday(iso);
  const name = day === 0 || day === 6 ? WEEKDAYS[day] : `${WEEKDAYS[day]}-feira`;
  return `${name}, ${d} de ${MONTHS[m - 1]} de ${y}`;
}

/** "30 de novembro a 6 de dezembro de 2026" (a semana da data). */
export function weekLabel(iso: string): string {
  const first = weekStart(iso);
  const last = addDays(first, 6);
  const [y1, m1, d1] = parts(first);
  const [y2, m2, d2] = parts(last);
  if (y1 !== y2) return `${d1} de ${MONTHS[m1 - 1]} de ${y1} a ${d2} de ${MONTHS[m2 - 1]} de ${y2}`;
  if (m1 !== m2) return `${d1} de ${MONTHS[m1 - 1]} a ${d2} de ${MONTHS[m2 - 1]} de ${y2}`;
  return `${d1} a ${d2} de ${MONTHS[m2 - 1]} de ${y2}`;
}

/** "Sex 04/12" (cabeçalho de coluna da semana). */
export function shortDayLabel(iso: string): string {
  const [, m, d] = parts(iso);
  return `${WEEKDAYS_SHORT[weekday(iso)]} ${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}`;
}

/** "09:00 – 10:30" de um intervalo ISO. */
export function rangeLabel(start: string, end: string): string {
  return `${start.slice(11, 16)} – ${end.slice(11, 16)}`;
}

/** "1h 30min", "45 min", "2h". */
export function durationLabel(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m} min`;
  return m === 0 ? `${h}h` : `${h}h ${m}min`;
}

/** Nome de cada situação, para leitura. */
export const VISIT_STATUS_LABELS: Record<VisitStatus, string> = {
  agendado: 'Agendado',
  confirmado: 'Confirmado',
  em_atendimento: 'Em atendimento',
  pronto: 'Pronto',
  entregue: 'Entregue',
  cancelado: 'Cancelado',
};

/** Próximas situações aceitas a partir de cada uma (a mesma máquina da API). */
export const NEXT_STATUS: Record<VisitStatus, readonly VisitStatus[]> = {
  agendado: ['confirmado', 'em_atendimento', 'cancelado'],
  confirmado: ['em_atendimento', 'cancelado'],
  em_atendimento: ['pronto'],
  pronto: ['entregue'],
  entregue: [],
  cancelado: [],
};

/** O verbo que leva a cada situação (menu e botões). */
export const STATUS_ACTION_LABELS: Record<VisitStatus, string> = {
  agendado: 'Reagendar',
  confirmado: 'Confirmar presença',
  em_atendimento: 'Iniciar atendimento',
  pronto: 'Marcar como pronto',
  entregue: 'Entregar ao tutor',
  cancelado: 'Cancelar atendimento',
};

/** Só agendados e confirmados podem ser movidos na agenda. */
export function isMovable(status: VisitStatus): boolean {
  return status === 'agendado' || status === 'confirmado';
}

/** Um intervalo a distribuir em faixas. */
export interface LaneItem {
  /** Início, em minutos (qualquer origem comum). */
  start: number;
  /** Fim, em minutos. */
  end: number;
}

/** Faixa de cada item e quantas faixas o seu grupo de sobrepostos tem. */
export interface LanePlace {
  /** Faixa (a partir de 0). */
  lane: number;
  /** Faixas do grupo de itens que se sobrepõem a este (direta ou indiretamente). */
  lanes: number;
}

/**
 * Distribui intervalos em faixas lado a lado, como as agendas: cada item vai à primeira faixa livre;
 * um grupo de itens encadeados por sobreposição divide a largura pelo número de faixas que usou.
 * Devolve o lugar de cada item na ordem dada.
 */
export function assignLanes(items: readonly LaneItem[]): LanePlace[] {
  const order = items.map((item, index) => ({ item, index })).sort((a, b) => a.item.start - b.item.start || b.item.end - a.item.end);
  const places: LanePlace[] = items.map(() => ({ lane: 0, lanes: 1 }));
  let group: number[] = [];
  let laneEnds: number[] = [];
  let groupEnd = -Infinity;
  const close = () => {
    for (const index of group) places[index]!.lanes = laneEnds.length;
    group = [];
    laneEnds = [];
  };
  for (const { item, index } of order) {
    if (item.start >= groupEnd) {
      close();
      groupEnd = item.end;
    } else {
      groupEnd = Math.max(groupEnd, item.end);
    }
    let lane = laneEnds.findIndex((end) => end <= item.start);
    if (lane < 0) lane = laneEnds.push(item.end) - 1;
    else laneEnds[lane] = item.end;
    places[index]!.lane = lane;
    group.push(index);
  }
  close();
  return places;
}

/** Equipe que atende cada categoria de serviço (a mesma regra da API: um agendamento, uma equipe). */
export const SERVICE_TEAMS: Record<string, 'banho_tosa' | 'veterinario' | 'recepcao'> = {
  banho: 'banho_tosa',
  tosa: 'banho_tosa',
  banho_tosa: 'banho_tosa',
  estetica: 'banho_tosa',
  consulta: 'veterinario',
  vacina: 'veterinario',
  hospedagem: 'recepcao',
};

/** Nome de cada equipe, para leitura. */
export const TEAM_LABELS: Record<string, string> = {
  banho_tosa: 'banho e tosa',
  veterinario: 'veterinária',
  recepcao: 'hospedagem',
};
