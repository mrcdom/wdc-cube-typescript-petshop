/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * O vocabulário dos pets: espécies (as do catálogo da rede), porte, sexo e a leitura de idade e peso.
 * Os códigos de espécie são os do endereço (`peb`) e os da API.
 */
import { I18n, t } from '../../../../i18n/i18n';
import { formatAge, SIZES, type AnimalSize } from '../../../../domain/index';
import { Clock } from '../../../../infra/index';

/** Espécies atendidas, na ordem do filtro. */
export const SPECIES_IDS = ['cao', 'gato', 'ave', 'roedor', 'reptil', 'peixe'] as const;

/** Espécie. */
export type SpeciesId = (typeof SPECIES_IDS)[number];

/** Nome de cada espécie. */
export const SPECIES_LABELS: Record<SpeciesId, string> = {
  get cao() {
    return t('pets.species.cao');
  },
  get gato() {
    return t('pets.species.gato');
  },
  get ave() {
    return t('pets.species.ave');
  },
  get roedor() {
    return t('pets.species.roedor');
  },
  get reptil() {
    return t('pets.species.reptil');
  },
  get peixe() {
    return t('pets.species.peixe');
  },
};

/** Nome de cada porte. */
export const SIZE_LABELS: Record<AnimalSize, string> = {
  get P() {
    return t('pets.sizes.P');
  },
  get M() {
    return t('pets.sizes.M');
  },
  get G() {
    return t('pets.sizes.G');
  },
  get GG() {
    return t('pets.sizes.GG');
  },
};

/** Os portes, na ordem. */
export const SIZE_CODES: readonly AnimalSize[] = SIZES;

/** Nome de cada sexo. */
export const SEX_LABELS: Record<'M' | 'F', string> = {
  get M() {
    return t('pets.sexes.M');
  },
  get F() {
    return t('pets.sexes.F');
  },
};

/** Sigla de "sem raça definida". */
export function srdLabel(): string {
  return t('pets.srd');
}

/** Nome da espécie (ou o código, se for de fora da lista). */
export function speciesLabel(id: string): string {
  return (SPECIES_IDS as readonly string[]).includes(id) ? SPECIES_LABELS[id as SpeciesId] : id;
}

/** Hoje, como data ISO local (`AAAA-MM-DD`), pelo relógio da aplicação. */
export function todayIso(): string {
  return Clock.INSTANCE.today();
}

/** Idade para leitura ("3 anos"), ou "idade desconhecida". */
export function ageLabel(birth: string | null, today = todayIso()): string {
  return birth ? formatAge(birth, today) || t('pets.newborn') : t('pets.ageUnknown');
}

/** Quilos com uma casa ("12,4"), no idioma atual. */
export function kgNumber(kg: number, signed = false): string {
  return I18n.INSTANCE.number(kg, { minimumFractionDigits: 1, maximumFractionDigits: 1, ...(signed ? { signDisplay: 'exceptZero' } : {}) });
}

/** Peso em gramas como quilos ("12,4 kg"). */
export function weightLabel(grams: number | null | undefined): string {
  return grams ? t('pets.kg', { value: kgNumber(grams / 1000) }) : '—';
}
