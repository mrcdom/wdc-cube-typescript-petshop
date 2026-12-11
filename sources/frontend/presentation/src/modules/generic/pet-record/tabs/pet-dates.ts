/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Datas da ficha do pet: o cadastro guarda texto ISO (`AAAA-MM-DD`); os campos de data trabalham com
 * `Date` local. A conversão fica num lugar só, na apresentação (regra 13), ao meio-dia local, para um
 * fuso não mudar o dia.
 */

/** `Date` local da data ISO, ou `null`. */
export function dateOfIso(iso: string | null | undefined): Date | null {
  return iso && /^\d{4}-\d{2}-\d{2}/.test(iso) ? new Date(`${iso.slice(0, 10)}T12:00:00`) : null;
}

/** Data ISO (`AAAA-MM-DD`) do dia local da `Date`. */
export function isoOfDate(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}
