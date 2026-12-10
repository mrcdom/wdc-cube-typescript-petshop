/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Operações puras sobre a cópia de trabalho do modelo de categorias: cada uma devolve um modelo
 * novo (ou um valor) e não toca no scope; quem guarda o resultado e redesenha é o presenter.
 */
import type { Category } from '../../../../../domain/index';
import type { RelationKind } from './product-categories.scope';

/**
 * Id do conceito no desenho: `c` + id da categoria. Só o número colidiria com as células "0" e "1"
 * que o maxGraph reserva (raiz e camada).
 */
export const conceptId = (id: number): string => `c${id}`;

/** O id da categoria de um conceito (`c12` → 12), ou `undefined`. */
export const categoryIdOf = (concept: string): number | undefined => (/^c\d+$/.test(concept) ? Number(concept.slice(1)) : undefined);

/** A categoria de id `id`, ou `undefined`. */
export function findCategory(model: readonly Category[], id: number | null | undefined): Category | undefined {
  return id === null || id === undefined ? undefined : model.find((c) => c.id === id);
}

/** O modelo com `category` no lugar da de mesmo id. */
export function replaceCategory(model: readonly Category[], category: Category): Category[] {
  return model.map((c) => (c.id === category.id ? category : c));
}

/** Os ids de todas as descendentes de `id`. */
export function descendantsOf(model: readonly Category[], id: number): Set<number> {
  const ids = new Set<number>();
  for (let grew = true; grew; ) {
    grew = false;
    for (const c of model) {
      if (c.parentId !== null && (c.parentId === id || ids.has(c.parentId)) && !ids.has(c.id)) {
        ids.add(c.id);
        grew = true;
      }
    }
  }
  return ids;
}

/** `id` pode passar a ter `parentId` como mãe sem formar ciclo? (`null` é raiz). */
export function canReparent(model: readonly Category[], id: number, parentId: number | null): boolean {
  return parentId === null || !descendantsOf(model, id).has(parentId);
}

/** O modelo sem a categoria `id` e sem as relações que apontavam para ela. */
export function removeCategory(model: readonly Category[], id: number): Category[] {
  return model.filter((c) => c.id !== id).map((c) => ({ ...c, relations: c.relations.filter((r) => r.targetId !== id) }));
}

/** O próximo id livre (o maior + 1). */
export function nextCategoryId(model: readonly Category[]): number {
  return model.reduce((max, c) => Math.max(max, c.id), 0) + 1;
}

/** A categoria sem a relação `kind` → `targetId`. */
export function withoutRelation(category: Category, kind: RelationKind, targetId: number): Category {
  return { ...category, relations: category.relations.filter((r) => !(r.kind === kind && r.targetId === targetId)) };
}

/** Os atributos digitados (um por linha): aparados, sem vazios nem repetidos, no máximo 20. */
export function parseAttributes(text: string): string[] {
  return [
    ...new Set(
      text
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean),
    ),
  ].slice(0, 20);
}

/** O nome digitado, aparado e limitado a 60 caracteres. */
export function cleanCategoryName(label: string): string {
  return label.trim().slice(0, 60);
}
