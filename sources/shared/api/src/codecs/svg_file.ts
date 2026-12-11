/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `svgFile` — a generated image's file name in the path: the record id on the client (`1` → `1.svg`); on the server,
 * a name other than `<id>.svg` is 404 `demo.bad_image_name`.
 */
import { DemoErrors } from '../demo/demo_types';
import { ParamError, type ParamCodec } from '../rest_codec';

export const svgFile: ParamCodec<number> = {
  encode: (value) => `${value}.svg`,
  decode(texts) {
    const match = /^(\d{1,9})\.svg$/.exec(texts[0] ?? '');
    if (!match) throw new ParamError(DemoErrors.BadImageName, 'notFound.image');
    return Number(match[1]);
  },
};
