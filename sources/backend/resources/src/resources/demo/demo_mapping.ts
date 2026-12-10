/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Leituras comuns às imagens geradas: o id do arquivo `<id>.svg`, o SVG como `RestBinary` e o caminho de categorias.
 */
import { DemoErrors, type RestBinary } from 'petshop-shared-api';
import type { PetshopData } from 'petshop-backend-domain';
import { fail } from '../../rest/resource';

/** Id do arquivo `<id>.svg`; senão, 404. */
export function svgId(file: string | number | undefined): number {
  const match = /^(\d{1,9})\.svg$/.exec(String(file ?? ''));
  if (!match) throw fail(DemoErrors.BadImageName, 'notFound.image');
  return Number(match[1]);
}

/** O SVG como arquivo exibido no lugar, em cache. */
export const svgBinary = (body: string): RestBinary => ({ bytes: body, contentType: 'image/svg+xml', cache: true });

/** Caminho de categorias até a raiz, pelos repositórios. */
export async function categoryPath(data: PetshopData, categoryId: number): Promise<string[]> {
  const names: string[] = [];
  let current = await data.categories.fetchById(categoryId);
  for (let guard = 0; current && guard < 10; guard++) {
    names.unshift(current.name);
    current = current.parentId === null ? null : await data.categories.fetchById(current.parentId);
  }
  return names;
}
