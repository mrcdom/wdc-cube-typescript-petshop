/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Textos de `pets`: pt-BR (base), en-US e it-IT. As chaves ficam sob `pets.` (ex.: `t('pets.title')`).
 */
import type { Shape } from '../shape';

export const pt = {};

export const en = {} satisfies Shape<typeof pt>;

export const it = {} satisfies Shape<typeof pt>;
