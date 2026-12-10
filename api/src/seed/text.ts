/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Texto da semente nos três idiomas. O vocabulário da geração é escrito como `tx(en, pt, it)`, e o registro recebe
 * a coluna padrão (inglês) e as de tradução (`name`, `name_pt`, `name_it`: ver `store/localized.ts`).
 *
 * A geração sorteia UMA vez e monta os três textos com o mesmo sorteio: a base é a mesma em todo idioma.
 */

/** Um texto nos três idiomas. */
export interface Text {
  en: string;
  pt: string;
  it: string;
}

/** A chave de um idioma num `Text` (`en-US` → `en`). */
export const textKey = (locale: string): keyof Text => (locale.startsWith('pt') ? 'pt' : locale.startsWith('it') ? 'it' : 'en');

/** Texto nos três idiomas. */
export const tx = (en: string, pt: string, it: string): Text => ({ en, pt, it });

/** Texto igual nos três idiomas (nome próprio, marca, medida). */
export const same = (text: string): Text => ({ en: text, pt: text, it: text });

/** Aplica uma função de montagem a cada idioma (`compose((l) => `${noun[l]} ${size}`)`). */
export function compose(build: (lang: keyof Text) => string): Text {
  return { en: build('en'), pt: build('pt'), it: build('it') };
}

/** As colunas de um campo traduzível: `{ name, name_pt, name_it }`. */
export function columns<F extends string>(field: F, text: Text): { [K in F | `${F}_pt` | `${F}_it`]: string } {
  return { [field]: text.en, [`${field}_pt`]: text.pt, [`${field}_it`]: text.it } as { [K in F | `${F}_pt` | `${F}_it`]: string };
}

/** As colunas de um campo que é lista de textos (`attributes`). */
export function listColumns<F extends string>(field: F, list: readonly Text[]): { [K in F | `${F}_pt` | `${F}_it`]: string[] } {
  return { [field]: list.map((t) => t.en), [`${field}_pt`]: list.map((t) => t.pt), [`${field}_it`]: list.map((t) => t.it) } as {
    [K in F | `${F}_pt` | `${F}_it`]: string[];
  };
}
