/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */

export const indexed = (labels: readonly string[]) => labels.map((label, index) => ({ value: String(index), label }));
