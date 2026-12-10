/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * O vocabulário dos pets: espécies (as do catálogo da rede), porte, sexo e a leitura de idade e peso.
 * Os códigos de espécie são os do endereço (`peb`) e os da API.
 */
import { formatAge, SIZES, type AnimalSize } from '../../../../domain/index';
import { Clock } from '../../../../infra/index';

/** Espécies atendidas, na ordem do filtro. */
export const SPECIES_IDS = ['cao', 'gato', 'ave', 'roedor', 'reptil', 'peixe'] as const;

/** Espécie. */
export type SpeciesId = (typeof SPECIES_IDS)[number];

/** Nome de cada espécie. */
export const SPECIES_LABELS: Record<SpeciesId, string> = {
  cao: 'Cão',
  gato: 'Gato',
  ave: 'Ave',
  roedor: 'Roedores e coelhos',
  reptil: 'Réptil',
  peixe: 'Peixe',
};

/** Nome de cada porte. */
export const SIZE_LABELS: Record<AnimalSize, string> = { P: 'Pequeno', M: 'Médio', G: 'Grande', GG: 'Gigante' };

/** Os portes, na ordem. */
export const SIZE_CODES: readonly AnimalSize[] = SIZES;

/** Nome de cada sexo. */
export const SEX_LABELS: Record<'M' | 'F', string> = { M: 'Macho', F: 'Fêmea' };

/** Nome da espécie (ou o código, se for de fora da lista). */
export function speciesLabel(id: string): string {
  return SPECIES_LABELS[id as SpeciesId] ?? id;
}

/** Hoje, como data ISO local (`AAAA-MM-DD`), pelo relógio da aplicação. */
export function todayIso(): string {
  return Clock.INSTANCE.today();
}

/** Idade para leitura ("3 anos"), ou "idade desconhecida". */
export function ageLabel(birth: string | null, today = todayIso()): string {
  return birth ? formatAge(birth, today) || 'recém-nascido' : 'idade desconhecida';
}

const kg = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

/** Peso em gramas como quilos ("12,4 kg"). */
export function weightLabel(grams: number | null | undefined): string {
  return grams ? `${kg.format(grams / 1000)} kg` : '—';
}
