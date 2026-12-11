/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Reads shared by the generated images: the id of the `<id>.svg` file, the SVG as a `RestBinary` and the category path.
 */
import { DemoErrors, type RestBinary } from 'petshop-shared-api';
import type { PetshopData } from 'petshop-backend-domain';
import { fail } from '../../rest/resource';

/** Id of the `<id>.svg` file; otherwise, 404. */
export function svgId(file: string | number | undefined): number {
  const match = /^(\d{1,9})\.svg$/.exec(String(file ?? ''));
  if (!match) throw fail(DemoErrors.BadImageName, 'notFound.image');
  return Number(match[1]);
}

/** The SVG as an inline-displayed file, cached. */
export const svgBinary = (body: string): RestBinary => ({ bytes: body, contentType: 'image/svg+xml', cache: true });

/** Category path up to the root, through the repositories. */
export async function categoryPath(data: PetshopData, categoryId: number): Promise<string[]> {
  const names: string[] = [];
  let current = await data.categories.fetchById(categoryId);
  for (let guard = 0; current && guard < 10; guard++) {
    names.unshift(current.name);
    current = current.parentId === null ? null : await data.categories.fetchById(current.parentId);
  }
  return names;
}
