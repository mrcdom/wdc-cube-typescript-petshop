/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Valid Brazilian documents for the demo records: CPF, CNPJ and EAN-13 (the check digits come from the domain).
 */
import { cnpjCheck, cpfCheck, eanCheck, isValidCpf } from 'petshop-backend-domain/util/text';
import type { Rng } from './rng';

/** Generates a valid CPF (digits only). */
export function randomCpf(rng: Rng): string {
  for (;;) {
    const cpf = cpfCheck(rng.digits(9));
    if (isValidCpf(cpf)) return cpf;
  }
}

/** Generates a valid CNPJ (head office `0001`). */
export function randomCnpj(rng: Rng): string {
  return cnpjCheck(`${rng.digits(8)}0001`);
}

/** Generates a valid EAN-13 with Brazil's prefix (789). */
export function randomEan(rng: Rng): string {
  return eanCheck(`789${rng.digits(9)}`);
}
