/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Tabela de CEP gerada: dentro das faixas das quatro cidades, cada CEP tem rua e bairro fixos
 * (calculados do número). Fora delas, não há endereço (`GET /cep/:cep` responde 404).
 */
import type { CepAddress } from 'petshop-shared-api';
import { hashText } from '../util/random';
import { onlyDigits } from '../util/text';
import { CEP_RANGES, DISTRICTS, STREETS } from './names';

/** Endereço de um CEP (a resposta de `GET /cep/:cep`). */
export type CepInfo = CepAddress;

/** O endereço de um CEP (8 dígitos), ou `undefined` fora das faixas conhecidas. */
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
