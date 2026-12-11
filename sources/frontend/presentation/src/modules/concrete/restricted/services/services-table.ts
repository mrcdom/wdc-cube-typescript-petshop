/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The services price table: the categories (closed address vocabulary), the editable
 * columns and the assembly of the rows (amounts in reais, as the grid edits them).
 */
import { t } from '../../../../i18n/i18n';
import { SIZES, type AnimalSize, type Service } from '../../../../domain/index';

/** Service categories the address accepts (the same as the API's). */
export const SERVICE_CATEGORY_IDS = ['bath', 'grooming', 'bath_grooming', 'beauty_care', 'consultation', 'vaccination', 'boarding'] as const;

/** Service category. */
export type ServiceCategoryId = (typeof SERVICE_CATEGORY_IDS)[number];

/** Fields the table edits: the duration and the price of each size. */
export const EDITABLE_FIELDS = ['minutes', ...SIZES] as const;

/** Editable field of the table. */
export type ServiceField = (typeof EDITABLE_FIELDS)[number];

/** Name of each size, for the column title. */
export const SIZE_LABELS: Record<AnimalSize, string> = {
  get S() {
    return t('services.sizes.S');
  },
  get M() {
    return t('services.sizes.M');
  },
  get L() {
    return t('services.sizes.L');
  },
  get XL() {
    return t('services.sizes.XL');
  },
};

/** A change not yet saved. */
export interface ServiceEdit {
  minutes?: number;
  prices?: Partial<Record<AnimalSize, number>>;
}

/** Table row: prices in reais (as the grid edits them) and the changed cells. */
export interface ServiceGridRow {
  id: number;
  name: string;
  category: string;
  categoryName: string;
  color: string;
  minutes: number;
  S: number;
  M: number;
  L: number;
  XL: number;
  /** Fields with an unsaved change (the grid highlights them). */
  changed: ServiceField[];
}

/** The row of a service, with the pending changes on top. */
export function serviceGridRow(service: Service, categoryName: string, edit: ServiceEdit | undefined): ServiceGridRow {
  const changed: ServiceField[] = [];
  const price = (size: AnimalSize) => {
    const cents = edit?.prices?.[size];
    if (cents !== undefined && cents !== service.prices[size]) changed.push(size);
    return (cents ?? service.prices[size]) / 100;
  };
  const minutes = edit?.minutes ?? service.minutes;
  if (minutes !== service.minutes) changed.push('minutes');
  return {
    id: service.id,
    name: service.name,
    category: service.category,
    categoryName,
    color: service.color,
    minutes,
    S: price('S'),
    M: price('M'),
    L: price('L'),
    XL: price('XL'),
    changed,
  };
}

/** Duration for display ("1h 30min", "45 min"). */
export function formatMinutes(minutes: number): string {
  if (minutes < 60) return t('services.minutes', { minutes });
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest ? t('services.hoursMinutes', { hours, minutes: rest }) : t('services.hours', { hours });
}
