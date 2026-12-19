/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The screen's texts, from the presentation's own message catalogs: the tests find the controls by the names the
 * user reads, in the test's language, and never repeat a text of the catalogs.
 *
 * The catalogs are read from the presentation's sources: its compiled `lib/` is for bundlers (extensionless imports),
 * which Node does not load, while the test runner compiles TypeScript sources on its own.
 */
import { I18n, type MessageKey, type MessageValues } from '../../../presentation/src/i18n/i18n';

export type { MessageKey };

/** The texts of one language. */
export class Texts {
  readonly #i18n = new I18n();

  constructor(readonly locale: string) {
    this.#i18n.use(locale);
  }

  /** The key's text, as the screen writes it (bound: `const { t } = texts`). */
  readonly t = (key: MessageKey, values?: MessageValues): string => this.#i18n.t(key, values);

  /** A number, as the screen writes it. */
  number(value: number): string {
    return this.#i18n.number(value);
  }

  /** A count message (`{count, plural, …}` with the number written as `{qty}` or `{total}`), as the lists write their totals. */
  count(key: MessageKey, count: number): string {
    const written = this.number(count);
    return this.t(key, { count, qty: written, total: written });
  }

  /** The number written in the language back to a number (`2,812` / `2.812` → 2812). */
  parseNumber(text: string): number {
    const digits = text.replace(/[^\d]/g, '');
    if (!digits) throw new Error(`No number in “${text}”`);
    return Number(digits);
  }
}
