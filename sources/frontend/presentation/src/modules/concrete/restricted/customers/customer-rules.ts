/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Regras do cadastro do tutor (CPF, telefone, e-mail): uma escrita só, para o cadastro novo e para a
 * ficha (regra 13). A API confere de novo; aqui é para acusar no campo antes de enviar.
 */

/** Só os dígitos. */
export const onlyDigits = (text: string): string => text.replace(/\D/g, '');

/** CPF com dígitos verificadores certos (11 dígitos, não todos iguais). */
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

/** Os dígitos de um telefone, sem o código do país (`+55`). */
export function phoneDigits(text: string): string {
  const digits = onlyDigits(text);
  return (digits.length > 11 && digits.startsWith('55') ? digits.slice(2) : digits).slice(0, 11);
}

/** Telefone com DDD: 10 (fixo) ou 11 (celular) dígitos. */
export function isValidPhone(raw: string): boolean {
  const digits = onlyDigits(raw);
  return digits.length === 10 || digits.length === 11;
}

/** E-mail na forma `nome@dominio.tld`. */
export function isValidEmail(text: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text.trim());
}
