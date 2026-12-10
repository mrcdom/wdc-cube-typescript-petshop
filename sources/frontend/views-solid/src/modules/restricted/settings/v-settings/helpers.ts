/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 */


export const indexed = (labels: readonly string[]) => labels.map((label, index) => ({ value: String(index), label }));
