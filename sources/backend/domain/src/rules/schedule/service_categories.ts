/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The service categories (the schedule's "type"): name and color of each one, and the profile that handles it.
 */
import type { User } from 'petshop-shared-api';
import type { Locale } from '../../locale';
import { tx, type Text } from '../../repo/translated_text';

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
