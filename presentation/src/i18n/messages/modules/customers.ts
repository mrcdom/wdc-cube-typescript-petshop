/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Textos de `customers`: pt-BR (base), en-US e it-IT. As chaves ficam sob `customers.` (ex.: `t('customers.title')`).
 */
import type { Shape } from '../shape';

export const pt = {};

export const en = {} satisfies Shape<typeof pt>;

export const it = {} satisfies Shape<typeof pt>;
