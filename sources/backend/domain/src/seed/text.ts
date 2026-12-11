/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Seed text in the three languages. The generation vocabulary is written as `tx(en, pt, it)`, and the record gets
 * the default column (English) and the translation ones (`name`, `name_pt`, `name_it`: see `data/localized.ts`).
 *
 * The generation draws ONCE and builds the three texts from the same draw: the database is the same in every
 * language.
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

/** Applies a build function to each language (`compose((l) => `${noun[l]} ${size}`)`). */
export function compose(build: (lang: keyof Text) => string): Text {
  return { en: build('en'), pt: build('pt'), it: build('it') };
}

/** The columns of a translatable field: `{ name, name_pt, name_it }`. */
export function columns<F extends string>(field: F, text: Text): { [K in F | `${F}_pt` | `${F}_it`]: string } {
  return { [field]: text.en, [`${field}_pt`]: text.pt, [`${field}_it`]: text.it } as { [K in F | `${F}_pt` | `${F}_it`]: string };
}

/** The columns of a field that is a list of texts (`attributes`). */
export function listColumns<F extends string>(field: F, list: readonly Text[]): { [K in F | `${F}_pt` | `${F}_it`]: string[] } {
  return { [field]: list.map((t) => t.en), [`${field}_pt`]: list.map((t) => t.pt), [`${field}_it`]: list.map((t) => t.it) } as {
    [K in F | `${F}_pt` | `${F}_it`]: string[];
  };
}
