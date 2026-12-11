/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The data languages: the language in which the repositories deliver and store translatable texts. The API messages
 * (petshop-backend-resources, i18n) use the same list.
 */

/** Supported languages; the first one is the default. */
export const LOCALES = ['pt-BR', 'en-US', 'it-IT'] as const;
export type Locale = (typeof LOCALES)[number];
