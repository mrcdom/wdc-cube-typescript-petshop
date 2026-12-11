/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The pets vocabulary: species (those of the network's catalog), size, sex and the display of age and weight.
 * The species codes are those of the address (`peb`) and of the API.
 */
import { I18n, t } from '../../../../i18n/i18n';
import { formatAge, SIZES, type AnimalSize } from '../../../../domain/index';
import { Clock } from '../../../../infra/index';

/** Species served, in the filter's order. */
export const SPECIES_IDS = ['dog', 'cat', 'bird', 'rodent', 'reptile', 'fish'] as const;

/** Species. */
export type SpeciesId = (typeof SPECIES_IDS)[number];

/** Name of each species. */
export const SPECIES_LABELS: Record<SpeciesId, string> = {
  get dog() {
    return t('pets.species.dog');
  },
  get cat() {
    return t('pets.species.cat');
  },
  get bird() {
    return t('pets.species.bird');
  },
  get rodent() {
    return t('pets.species.rodent');
  },
  get reptile() {
    return t('pets.species.reptile');
  },
  get fish() {
    return t('pets.species.fish');
  },
};

/** Name of each size. */
export const SIZE_LABELS: Record<AnimalSize, string> = {
  get S() {
    return t('pets.sizes.S');
  },
  get M() {
    return t('pets.sizes.M');
  },
  get L() {
    return t('pets.sizes.L');
  },
  get XL() {
    return t('pets.sizes.XL');
  },
};

/** Short label of each size, as the screen shows the code ("P", "M", "G", "GG" in pt-BR). */
export const SIZE_SHORT_LABELS: Record<AnimalSize, string> = {
  get S() {
    return t('pets.sizeCodes.S');
  },
  get M() {
    return t('pets.sizeCodes.M');
  },
  get L() {
    return t('pets.sizeCodes.L');
  },
  get XL() {
    return t('pets.sizeCodes.XL');
  },
};

/** The sizes, in order. */
export const SIZE_CODES: readonly AnimalSize[] = SIZES;

/** Name of each sex. */
export const SEX_LABELS: Record<'M' | 'F', string> = {
  get M() {
    return t('pets.sexes.M');
  },
  get F() {
    return t('pets.sexes.F');
  },
};

/** Abbreviation of "no defined breed". */
export function srdLabel(): string {
  return t('pets.srd');
}

/** Name of the species (or the code, if it is from outside the list). */
export function speciesLabel(id: string): string {
  return (SPECIES_IDS as readonly string[]).includes(id) ? SPECIES_LABELS[id as SpeciesId] : id;
}

/** Today, as a local ISO date (`YYYY-MM-DD`), by the application clock. */
export function todayIso(): string {
  return Clock.INSTANCE.today();
}

/** Age for display ("3 anos"), or "idade desconhecida". */
export function ageLabel(birth: string | null, today = todayIso()): string {
  return birth ? formatAge(birth, today) || t('pets.newborn') : t('pets.ageUnknown');
}

/** Kilos with one decimal ("12,4"), in the current language. */
export function kgNumber(kg: number, signed = false): string {
  return I18n.INSTANCE.number(kg, { minimumFractionDigits: 1, maximumFractionDigits: 1, ...(signed ? { signDisplay: 'exceptZero' } : {}) });
}

/** Weight in grams as kilos ("12,4 kg"). */
export function weightLabel(grams: number | null | undefined): string {
  return grams ? t('pets.kg', { value: kgNumber(grams / 1000) }) : '—';
}
