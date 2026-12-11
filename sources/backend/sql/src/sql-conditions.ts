/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Building the `WHERE` and the `ORDER BY` of `SqlRepository`: criteria → conditions (with translatable text in the
 * context's language) and the table order or the requested one.
 */
import {
  customerOrderTerms,
  customerSituationDay,
  TRANSLATABLE,
  type CollectionName,
  type Locale,
  type CustomerCriteria,
  type PetshopCriteria,
  type SituationCriterion,
} from 'petshop-backend-domain';
import { InvalidRequestException, type Criteria } from 'wdc-framework-domain';
import { CriterionTranslator, exists, fieldOf, quoteName, select, sql, type Condition, type Field, type SortField } from 'wdc-framework-sql';
import { situationExpr } from './customer-situation';
import { CRITERIA, TABLES, type PetshopTable } from './tables';

/** A collection's own translatable fields (not those of list items). */
const OWN_TRANSLATABLE = Object.fromEntries(
  Object.entries(TRANSLATABLE).map(([name, specs]) => [name, new Set(specs.filter((s) => !s.includes('[]')))]),
) as Partial<Record<CollectionName, ReadonlySet<string>>>;

const SUFFIX: Record<Locale, string | undefined> = { 'en-US': undefined, 'pt-BR': 'pt', 'it-IT': 'it' };

/** The column (or the expression in the language, for translatable text) of a field. */
export function fieldExpr(name: CollectionName, locale: Locale, t: PetshopTable, field: string): Field<unknown> {
  const spec = TABLES[name].specs.find((s) => s.field === field);
  if (!spec) throw new Error(`${name}: field without a column: ${field}`);
  const column = t.cols[spec.column]!;
  const suffix = SUFFIX[locale];
  if (!suffix || !OWN_TRANSLATABLE[name]?.has(field)) return column;
  const own = t.cols[`${spec.column}_${suffix}`]!;
  return sql`COALESCE(NULLIF(${own}, ''), ${column})`;
}

/** The conditions of a criteria object (and of the `anyOf` groups). A set criterion without a mapping is rejected. */
export function conditions(name: CollectionName, locale: Locale, t: PetshopTable, criteria: Criteria): Condition {
  const mapped = CRITERIA[name];
  const parts: (Condition | null)[] = [];
  for (const criterion of criteria.criterions()) {
    if (!criterion.isSet()) continue;
    const target = mapped[criterion.name()];
    if (target === undefined) throw new Error(`${name}: criterion '${criterion.name()}' without a mapping`);
    if (target === 'situation:') {
      // the customer's situation on the criterion's day (see customer-situation.ts)
      parts.push(CriterionTranslator.translate(situationExpr(t, (criterion as SituationCriterion<unknown>).day()), criterion as never));
    } else if (target.startsWith('anyItem:')) {
      // some item of the jsonb list matches (the items are numbers: ids)
      const list = t.cols[TABLES[name].specs.find((s) => s.field === target.slice(8))!.column]!;
      const item = fieldOf<number>({ render: () => '(item.value)::bigint' });
      const onItem = CriterionTranslator.translate(item, criterion as never);
      parts.push(
        onItem &&
          exists(
            select(sql`1`)
              .from(sql`jsonb_array_elements_text(${list}) AS item`)
              .where(onItem),
          ),
      );
    } else {
      parts.push(CriterionTranslator.translate(fieldExpr(name, locale, t, target), criterion as never));
    }
  }
  parts.push(CriterionTranslator.anyOf(criteria.anyOf(), (group) => conditions(name, locale, t, group)));
  return CriterionTranslator.and(parts);
}

/**
 * The order: the table's, except the one requested for customers (`customerOrderTerms`, with the id as
 * tie-breaker). A requested but unknown order is rejected, as in memory.
 */
export function ordering(name: CollectionName, t: PetshopTable, criteria: Criteria): SortField[] {
  const orderBy = (criteria as Partial<PetshopCriteria>).orderBy;
  if (orderBy && name === 'customers') {
    const day = (criteria as CustomerCriteria).situationDay;
    const fields = customerOrderTerms(orderBy).map(({ field, desc }) => {
      const expr: Field<unknown> = field === 'situation' ? situationExpr(t, customerSituationDay(day)) : t.cols[field === 'createdAt' ? 'created_at' : field]!;
      return desc ? expr.desc() : expr.asc();
    });
    return [...fields, t.cols['id']!.asc()];
  }
  if (orderBy) throw new InvalidRequestException(`${name}: unknown order: ${orderBy}`);
  if (name === 'species') return [fieldOf({ render: () => `${quoteName(t.qualifier)}."pos"` }).asc()];
  return TABLES[name].keys.map((k) => t.cols[k.column]!.asc());
}
