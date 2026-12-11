/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The mapping of a category's attributes (child table `category_attributes`, owned by the category: no repository of
 * its own; read through the category's projection, written by `CategoryRepositoryImpl` in cascade).
 *
 * The attributes are a translatable **list** (see the SQL mapping): the language is chosen per category. The rows
 * are read through a source that does that choice: each category's rows in its language's list (the language's
 * column when any row of the category has it, otherwise the default one), the rows where it is empty left out, the
 * chosen text as the row's `name`.
 */
import { CategoryAttribute, columnOf, type ChildRow } from 'petshop-backend-domain';
import { MemoryOrder, MemoryQueryBuilder, type MemoryQuery, type RowSource, type SortKey } from 'wdc-framework-memory';
import { MemoryScope } from '../base/memory_scope';
import { CategoryRepositoryImpl } from './category_repository_impl';

const stored = MemoryScope.source((db) => db.child('category_attributes'));

/** The rows (of any categories) in each one's language list, with the chosen text as `name`. */
function inLanguage(rows: readonly Readonly<ChildRow>[]): Readonly<ChildRow>[] {
  const column = columnOf('name', MemoryScope.current().locale);
  const own = new Set<unknown>();
  if (column !== 'name') for (const row of rows) if (row[column] != null) own.add(row['categoryId']);
  const out: ChildRow[] = [];
  for (const row of rows) {
    const name = own.has(row['categoryId']) ? row[column] : row['name'];
    if (name != null) out.push({ ...row, name });
  }
  return out;
}

/** The attributes in the scope's language (an index lookup gives one category's rows: its list is chosen whole). */
const attributes: RowSource<ChildRow> = {
  rows: () => inLanguage([...stored.rows()]),
  index: <V>(valueOf: (row: ChildRow) => V | null | undefined) => {
    const index = stored.index!(valueOf);
    return { get: (value: V | null | undefined) => inLanguage(index.get(value)) };
  },
};

export class CategoryAttributeMapping {
  static readonly QUERY: MemoryQuery<CategoryAttribute, ChildRow> = new MemoryQueryBuilder<CategoryAttribute, ChildRow>()
    .setBeanFactory(() => new CategoryAttribute())
    .setTable(attributes)
    .setOrdering(() => CategoryAttributeMapping.orderingOf())
    .addI32(
      'position',
      (b) => b.position,
      (b, v) => (b.position = v),
      (r) => r['pos'] as number,
    )
    .addStr(
      'name',
      (b) => b.name,
      (b, v) => (b.name = v),
      (r) => r['name'] as string,
    )
    .lazy((qb) => {
      qb.addBeanField(
        'category',
        (b) => b.category,
        (b, v) => (b.category = v),
        CategoryRepositoryImpl.QUERY,
        { parent: (r) => r['categoryId'], child: (r) => r.id },
        (key) => key.addI64('id', (r) => r['categoryId'] as number),
      );
    })
    .build();

  /** The list order. */
  static orderingOf(): SortKey<ChildRow>[] {
    return [MemoryOrder.asc((r) => r['pos'])];
  }
}
