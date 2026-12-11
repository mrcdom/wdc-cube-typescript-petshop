/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Generated CEP table: within the ranges of the four cities, each CEP has a fixed street and district
 * (computed from the number). Outside them, there is no address (`GET /cep/:cep` answers 404).
 */
import type { CepAddress } from 'petshop-shared-api';
import { hashText } from 'petshop-backend-domain/util/hash';
import { onlyDigits } from 'petshop-backend-domain/util/text';
import { CEP_RANGES, DISTRICTS, STREETS } from './names';

/** Address of a CEP (the response of `GET /cep/:cep`). */
export type CepInfo = CepAddress;

/** The address of a CEP (8 digits), or `undefined` outside the known ranges. */
export function cepInfo(cep: string): CepInfo | undefined {
  const digits = onlyDigits(cep);
  if (digits.length !== 8) return undefined;
  const prefix = Number(digits.slice(0, 5));
  for (const [id, range] of Object.entries(CEP_RANGES)) {
    if (prefix < range.from || prefix > range.to) continue;
    const unitId = Number(id);
    const districts = DISTRICTS[unitId]!;
    const hash = hashText(digits);
    return {
      cep: digits,
      street: STREETS[hash % STREETS.length]!,
      district: districts[Math.floor(prefix / 7) % districts.length]!,
      city: range.city,
      state: range.state,
      unitId,
    };
  }
  return undefined;
}
