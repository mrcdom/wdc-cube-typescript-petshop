/*
 * Internationalization: the catalogs of the three languages compile, and text and numbers follow the chosen language.
 */
import { afterEach, describe, expect, it } from 'vitest';
import { formatAge, formatDate, formatMoney } from 'petshop-frontend-presentation/domain';
import { I18n, LOCALES, t, type MessageKey } from 'petshop-frontend-presentation/i18n';
import { AppearanceService, preferredLocale } from 'petshop-frontend-presentation/settings';
import { enUS } from '../../presentation/src/i18n/messages/en-US';
import { itIT } from '../../presentation/src/i18n/messages/it-IT';
import { ptBR } from '../../presentation/src/i18n/messages/pt-BR';

/** The keys (leaves) of a catalog. */
function keysOf(node: object, prefix = ''): string[] {
  return Object.entries(node).flatMap(([key, value]) => (typeof value === 'string' ? [`${prefix}${key}`] : keysOf(value as object, `${prefix}${key}.`)));
}

afterEach(() => I18n.INSTANCE.use('pt-BR'));

describe('i18n', () => {
  it('the three catalogs have the same keys', () => {
    const base = keysOf(ptBR).sort();
    expect(keysOf(enUS).sort()).toEqual(base);
    expect(keysOf(itIT).sort()).toEqual(base);
  });

  it('every message compiles and formats in every language', () => {
    const values = { count: 2, name: 'x', unit: 'x', login: 'x', password: 'x', users: 'x', size: 14, min: 1, max: 2 };
    for (const locale of LOCALES) {
      I18n.INSTANCE.use(locale);
      for (const key of keysOf(ptBR)) expect(() => t(key as MessageKey, values), `${locale} ${key}`).not.toThrow();
    }
  });

  it('text, plurals, currency and dates follow the language', () => {
    expect(t('sections.stock')).toBe('Estoque');
    expect(formatAge('2024-01-10', '2026-02-10')).toBe('2 anos');
    expect(formatMoney(123450)).toBe('R$ 1.234,50');
    expect(formatDate('2026-12-04')).toBe('04/12/2026');

    I18n.INSTANCE.use('en-US');
    expect(t('sections.stock')).toBe('Stock');
    expect(formatAge('2025-01-10', '2026-01-10')).toBe('1 year');
    expect(formatMoney(123450)).toBe('R$1,234.50');
    expect(formatDate('2026-12-04')).toBe('12/04/2026');

    I18n.INSTANCE.use('it-IT');
    expect(t('sections.stock')).toBe('Magazzino');
    expect(formatAge('2026-01-01', '2026-04-01')).toBe('3 mesi');
    expect(formatDate('2026-12-04')).toBe('04/12/2026');
  });

  it('whoever never chose gets the browser language, or English', () => {
    const localeFor = (languages: string[]) => (AppearanceService.INSTANCE.install(() => {}, languages), preferredLocale());
    expect(localeFor(['it-CH', 'en'])).toBe('it-IT');
    expect(localeFor(['fr-FR', 'pt-PT'])).toBe('pt-BR');
    expect(localeFor(['en-GB'])).toBe('en-US');
    expect(localeFor(['de-DE', 'fr'])).toBe('en-US');
    expect(localeFor([])).toBe('en-US');
  });

  it('an unknown language falls back to the default', () => {
    I18n.INSTANCE.use('fr-FR');
    expect(I18n.INSTANCE.locale).toBe('pt-BR');
  });
});
