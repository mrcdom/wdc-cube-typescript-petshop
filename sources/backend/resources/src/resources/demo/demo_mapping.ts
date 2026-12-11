/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Reads shared by the generated images: the id of the `<id>.svg` file and the SVG as a `RestBinary`.
 */
import { DemoErrors, type RestBinary } from 'petshop-shared-api';
import { fail } from '../../rest/resource';

/** Id of the `<id>.svg` file; otherwise, 404. */
export function svgId(file: string | number | undefined): number {
  const match = /^(\d{1,9})\.svg$/.exec(String(file ?? ''));
  if (!match) throw fail(DemoErrors.BadImageName, 'notFound.image');
  return Number(match[1]);
}

/** The SVG as an inline-displayed file, cached. */
export const svgBinary = (body: string): RestBinary => ({ bytes: body, contentType: 'image/svg+xml', cache: true });
