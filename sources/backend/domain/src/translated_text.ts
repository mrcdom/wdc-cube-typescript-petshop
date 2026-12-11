/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * A text in the three languages, as the reference data and the seed write it: `tx(en, pt, it)`. The record gets the
 * default column (English) and the translation ones (`name`, `name_pt`, `name_it`: see `localized.ts`).
 */

/** A text in the three languages. */
export interface Text {
  en: string;
  pt: string;
  it: string;
}

/** The key of a language in a `Text` (`en-US` → `en`). */
export const textKey = (locale: string): keyof Text => (locale.startsWith('pt') ? 'pt' : locale.startsWith('it') ? 'it' : 'en');

/** Text in the three languages. */
export const tx = (en: string, pt: string, it: string): Text => ({ en, pt, it });

/** The same text in the three languages (proper name, brand, measure). */
export const same = (text: string): Text => ({ en: text, pt: text, it: text });
