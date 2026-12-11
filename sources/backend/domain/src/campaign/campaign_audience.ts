/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * A campaign's audience. The filter is `key=value;key=value` text with the keys `species` (dog, cat...), `unit` (id),
 * `marketing` (1 = only those who opt in) and `situation` (active, inactive, debtor).
 */
import type { CustomerSituation } from 'petshop-shared-api';
import { CUSTOMER_SITUATIONS } from '../customer/customer_situation';

/** Parsed audience filter. */
export interface Audience {
  species?: string;
  unitId?: number;
  marketing?: boolean;
  situation?: CustomerSituation;
}

/** Parses the audience filter; unknown keys are ignored. */
export function parseAudience(filter: string): Audience {
  const audience: Audience = {};
  for (const part of filter.split(';')) {
    const [key, value] = part.split('=').map((s) => s.trim()) as [string, string | undefined];
    if (!value) continue;
    if (key === 'species') audience.species = value;
    else if (key === 'unit' && /^\d+$/.test(value)) audience.unitId = Number(value);
    else if (key === 'marketing') audience.marketing = value === '1';
    else if (key === 'situation' && (CUSTOMER_SITUATIONS as readonly string[]).includes(value)) audience.situation = value as CustomerSituation;
  }
  return audience;
}

/** Is the customer in the audience? */
export function inAudience(
  audience: Audience,
  customer: { unitId?: number | undefined; marketing?: boolean | undefined },
  pets: readonly { speciesId?: string | undefined }[],
  situation: () => CustomerSituation,
): boolean {
  if (audience.unitId !== undefined && customer.unitId !== audience.unitId) return false;
  if (audience.marketing && !customer.marketing) return false;
  if (audience.species && !pets.some((p) => p.speciesId === audience.species)) return false;
  if (audience.situation && situation() !== audience.situation) return false;
  return true;
}
