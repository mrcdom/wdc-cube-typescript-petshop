/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Pure calculations of the product record: the form values (from the server or empty), whether they changed,
 * the draft to save, the stock rows and the category and supplier options. Nothing here touches
 * the scope; the presenter applies what these functions return.
 */
import { formatDate } from '../../../../../domain/index';
import { centsToField, fieldToCents, isValidEan, parseTags, STOCK_STATUS_LABELS } from '../catalog-format';
import type { CategoryRow, ProductDetail, ProductDraft, SupplierOption } from '../products.types';
import type { ChoiceOption, LevelRow, ProductDetailScope } from './product-detail.scope';

/** The form values, to know whether they changed. */
export type FormValues = Pick<ProductDetailScope, 'name' | 'ean' | 'priceText' | 'costText' | 'tagsText' | 'active' | 'categoryId' | 'supplierId'>;

/** The empty form for creation. */
export function emptyForm(): FormValues {
  return { name: '', ean: '', priceText: '', costText: '', tagsText: '', active: true, categoryId: undefined, supplierId: undefined };
}

/** The form with the server's product. */
export function formOf(detail: ProductDetail): FormValues {
  return {
    name: detail.name,
    ean: detail.ean,
    priceText: centsToField(detail.price),
    costText: centsToField(detail.cost),
    tagsText: detail.tags.join(', '),
    active: detail.active,
    categoryId: detail.categoryId,
    supplierId: detail.supplierId,
  };
}

/** Does any field of `current` differ from the loaded one? */
export function formChanged(loaded: FormValues, current: FormValues): boolean {
  return (Object.keys(loaded) as (keyof FormValues)[]).some((field) => current[field] !== loaded[field]);
}

/** The draft to save, or `undefined` if some field is not valid. */
export function draftOf(values: FormValues): ProductDraft | undefined {
  const price = fieldToCents(values.priceText);
  const cost = fieldToCents(values.costText);
  const ean = values.ean.trim();
  if (!values.name.trim() || price === undefined || cost === undefined || !isValidEan(ean)) return undefined;
  if (values.categoryId === undefined || values.supplierId === undefined) return undefined;
  return {
    name: values.name.trim(),
    ean,
    categoryId: values.categoryId,
    supplierId: values.supplierId,
    tags: parseTags(values.tagsText),
    price,
    cost,
    active: values.active,
  };
}

/** The stock of each unit, for the table. */
export function levelRows(detail: ProductDetail): LevelRow[] {
  return detail.levels.map((level) => ({
    unitId: level.unitId,
    unitName: level.unitName,
    quantity: level.quantity,
    minimum: level.minimum,
    status: level.status,
    statusLabel: STOCK_STATUS_LABELS[level.status],
    batch: level.batch || '—',
    expires: formatDate(level.expires) || '—',
  }));
}

/** Only leaf categories receive products; the label carries the path, and the list comes sorted by it. */
export function categoryOptions(categories: readonly CategoryRow[], compare: (a: string, b: string) => number): ChoiceOption[] {
  const byId = new Map(categories.map((c) => [c.id, c]));
  const hasChildren = new Set(categories.map((c) => c.parentId).filter((id): id is number => id !== null));
  const pathOf = (category: CategoryRow) => {
    const names: string[] = [];
    for (let c: CategoryRow | undefined = category, guard = 0; c && guard < 10; guard++) {
      names.unshift(c.name);
      c = c.parentId === null ? undefined : byId.get(c.parentId);
    }
    return names.join(' › ');
  };
  return categories
    .filter((c) => !hasChildren.has(c.id))
    .map((c) => ({ id: c.id, label: pathOf(c) }))
    .sort((a, b) => compare(a.label, b.label));
}

/** The suppliers, as options. */
export function supplierOptions(suppliers: readonly SupplierOption[]): ChoiceOption[] {
  return suppliers.map((s) => ({ id: s.id, label: s.name }));
}
