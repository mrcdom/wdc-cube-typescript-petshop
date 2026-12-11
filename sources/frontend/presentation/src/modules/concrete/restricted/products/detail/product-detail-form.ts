/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Cálculos puros da ficha do produto: os valores do formulário (do servidor ou vazios), se mudaram,
 * o rascunho a gravar, as linhas de estoque e as opções de categoria e fornecedor. Nada aqui toca
 * no scope; o presenter aplica o que estas funções devolvem.
 */
import { formatDate } from '../../../../../domain/index';
import { centsToField, fieldToCents, isValidEan, parseTags, STOCK_STATUS_LABELS } from '../catalog-format';
import type { CategoryRow, ProductDetail, ProductDraft, SupplierOption } from '../products.types';
import type { ChoiceOption, LevelRow, ProductDetailScope } from './product-detail.scope';

/** Os valores do formulário, para saber se mudou. */
export type FormValues = Pick<ProductDetailScope, 'name' | 'ean' | 'priceText' | 'costText' | 'tagsText' | 'active' | 'categoryId' | 'supplierId'>;

/** O formulário vazio da inclusão. */
export function emptyForm(): FormValues {
  return { name: '', ean: '', priceText: '', costText: '', tagsText: '', active: true, categoryId: undefined, supplierId: undefined };
}

/** O formulário com o produto do servidor. */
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

/** Algum campo de `current` difere do carregado? */
export function formChanged(loaded: FormValues, current: FormValues): boolean {
  return (Object.keys(loaded) as (keyof FormValues)[]).some((field) => current[field] !== loaded[field]);
}

/** O rascunho a gravar, ou `undefined` se algum campo não vale. */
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

/** O estoque de cada unidade, para a tabela. */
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

/** Só categorias finais recebem produtos; o rótulo leva o caminho, e a lista vem ordenada por ele. */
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

/** Os fornecedores, como opções. */
export function supplierOptions(suppliers: readonly SupplierOption[]): ChoiceOption[] {
  return suppliers.map((s) => ({ id: s.id, label: s.name }));
}
