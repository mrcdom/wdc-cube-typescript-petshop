/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Textos de `sales`: pt-BR (base), en-US e it-IT. As chaves ficam sob `sales.` (ex.: `t('sales.title')`).
 */
import type { Shape } from '../shape';

export const pt = {};

export const en = {} satisfies Shape<typeof pt>;

export const it = {} satisfies Shape<typeof pt>;
