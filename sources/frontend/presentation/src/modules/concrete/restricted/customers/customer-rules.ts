/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Customer registration rules (CPF, phone, email): a single writing, for the new registration and for the
 * record (rule 13). The API checks again; here it is to flag the field before sending.
 */

/** Digits only. */
export const onlyDigits = (text: string): string => text.replace(/\D/g, '');

/** CPF with correct check digits (11 digits, not all equal). */
export function isValidCpf(raw: string): boolean {
  const cpf = onlyDigits(raw);
  if (cpf.length !== 11 || /^(\d)\1{10}$/.test(cpf)) return false;
  const digit = (length: number) => {
    let sum = 0;
    for (let i = 0; i < length; i++) sum += Number(cpf[i]) * (length + 1 - i);
    const rest = (sum * 10) % 11;
    return rest === 10 ? 0 : rest;
  };
  return digit(9) === Number(cpf[9]) && digit(10) === Number(cpf[10]);
}

/** The digits of a phone, without the country code (`+55`). */
export function phoneDigits(text: string): string {
  const digits = onlyDigits(text);
  return (digits.length > 11 && digits.startsWith('55') ? digits.slice(2) : digits).slice(0, 11);
}

/** Phone with area code: 10 (landline) or 11 (mobile) digits. */
export function isValidPhone(raw: string): boolean {
  const digits = onlyDigits(raw);
  return digits.length === 10 || digits.length === 11;
}

/** Email in the form `name@domain.tld`. */
export function isValidEmail(text: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text.trim());
}
