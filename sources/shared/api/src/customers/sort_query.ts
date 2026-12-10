/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Ajudante interno das ações de lista (tutores e pets): a ordenação como parâmetro da consulta.
 */
import type { SortTerm } from "../rest_types";

/** `sort=campo:asc,campo2:desc` (ausente sem termos). */
export function sortQuery(terms: readonly SortTerm[]): string | undefined {
  return terms.length
    ? terms.map((t) => `${t.field}:${t.desc ? "desc" : "asc"}`).join(",")
    : undefined;
}
