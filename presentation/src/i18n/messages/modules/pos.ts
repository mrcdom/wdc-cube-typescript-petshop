/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Textos de `pos`: pt-BR (base), en-US e it-IT. As chaves ficam sob `pos.` (ex.: `t('pos.title')`).
 */
import type { Shape } from '../shape';

export const pt = {};

export const en = {} satisfies Shape<typeof pt>;

export const it = {} satisfies Shape<typeof pt>;
