/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Campaign audience filter: the text the API understands (`species=dog;unit=1;marketing=1;situation=active`)
 * and the form's choices.
 */
import { I18n, t } from '../../../../i18n/i18n';

/** Species the filter accepts (the API's), with the name. */
export const AUDIENCE_SPECIES: readonly { id: string; label: string }[] = [
  {
    id: 'dog',
    get label() {
      return t('campaigns.species.dog');
    },
  },
  {
    id: 'cat',
    get label() {
      return t('campaigns.species.cat');
    },
  },
  {
    id: 'bird',
    get label() {
      return t('campaigns.species.bird');
    },
  },
  {
    id: 'rodent',
    get label() {
      return t('campaigns.species.rodent');
    },
  },
  {
    id: 'reptile',
    get label() {
      return t('campaigns.species.reptile');
    },
  },
  {
    id: 'fish',
    get label() {
      return t('campaigns.species.fish');
    },
  },
];

/** Customer situations the filter accepts. */
export const AUDIENCE_SITUATIONS: readonly { id: string; label: string }[] = [
  {
    id: 'active',
    get label() {
      return t('campaigns.situation.active');
    },
  },
  {
    id: 'inactive',
    get label() {
      return t('campaigns.situation.inactive');
    },
  },
  {
    id: 'debtor',
    get label() {
      return t('campaigns.situation.debtor');
    },
  },
];

/** Audience filter, parsed. */
export interface Audience {
  species?: string | undefined;
  unitId?: number | undefined;
  marketing: boolean;
  situation?: string | undefined;
}

/** Reads the filter text; unknown keys and values are ignored. */
export function parseAudience(filter: string): Audience {
  const audience: Audience = { marketing: false };
  for (const part of filter.split(';')) {
    const [key, value] = part.split('=').map((s) => s.trim()) as [string, string | undefined];
    if (!value) continue;
    if (key === 'species' && AUDIENCE_SPECIES.some((s) => s.id === value)) audience.species = value;
    else if (key === 'unit' && /^\d{1,6}$/.test(value)) audience.unitId = Number(value);
    else if (key === 'marketing') audience.marketing = value === '1';
    else if (key === 'situation' && AUDIENCE_SITUATIONS.some((s) => s.id === value)) audience.situation = value;
  }
  return audience;
}

/** Writes the filter in the API's text. */
export function writeAudience(audience: Audience): string {
  const parts: string[] = [];
  if (audience.species) parts.push(`species=${audience.species}`);
  if (audience.unitId !== undefined) parts.push(`unit=${audience.unitId}`);
  if (audience.marketing) parts.push('marketing=1');
  if (audience.situation) parts.push(`situation=${audience.situation}`);
  return parts.join(';');
}

/** The filter in words ("Gatos · só quem aceita e-mail"), for the list. */
export function describeAudience(audience: Audience, unitName: (id: number) => string | undefined): string {
  const parts: string[] = [];
  parts.push(AUDIENCE_SPECIES.find((s) => s.id === audience.species)?.label ?? t('campaigns.audience.allOwners'));
  if (audience.unitId !== undefined) parts.push(unitName(audience.unitId) ?? t('campaigns.audience.unit', { id: audience.unitId }));
  if (audience.situation) parts.push(AUDIENCE_SITUATIONS.find((s) => s.id === audience.situation)!.label.toLocaleLowerCase(I18n.INSTANCE.locale));
  if (audience.marketing) parts.push(t('campaigns.audience.marketingOnly'));
  return parts.join(' · ');
}
