/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Reads shared by the generated images: the id of the `<id>.svg` file and the SVG as a `RestBinary`.
 */
import { type RestBinary } from 'petshop-shared-api';

/** The SVG as an inline-displayed file, cached. */
export const svgBinary = (body: string): RestBinary => ({ bytes: body, contentType: 'image/svg+xml', cache: true });
