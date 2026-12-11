/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `sort(fields)` — the order of a list: `sort=field:asc,field2:desc` with the given fields (a repeated field keeps
 * the first term). A wrong shape: 400 `request.sortInvalid`; a field outside the list: 400 `request.sortField`.
 */
import { RestErrors } from '../rest_error';
import { ParamError, type ParamCodec } from '../rest_codec';
import type { SortTerm } from '../rest_types';
import { firstText } from './first';

export function sort(fields: readonly string[]): ParamCodec<readonly SortTerm[]> {
  return {
    encode: (terms) => (terms.length ? terms.map((t) => `${t.field}:${t.desc ? 'desc' : 'asc'}`).join(',') : undefined),
    decode(texts) {
      const raw = firstText(texts);
      if (raw === undefined) return undefined;
      const terms: SortTerm[] = [];
      for (const part of raw.split(',')) {
        const match = /^([a-zA-Z][a-zA-Z0-9]{0,31}):(asc|desc)$/.exec(part);
        if (!match) throw new ParamError(RestErrors.BadRequest, 'request.sortInvalid', { part });
        if (!fields.includes(match[1]!)) throw new ParamError(RestErrors.BadRequest, 'request.sortField', { field: match[1]!, allowed: fields.join(', ') });
        if (!terms.some((t) => t.field === match[1])) terms.push({ field: match[1]!, desc: match[2] === 'desc' });
      }
      return terms;
    },
  };
}
