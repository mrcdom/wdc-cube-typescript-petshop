/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Filtro de público das campanhas: o texto que a API entende (`especie=cao;unidade=1;marketing=1;situacao=ativo`)
 * e as escolhas do formulário.
 */
import { I18n, t } from '../../../../i18n/i18n';

/** Espécies que o filtro aceita (as da API), com o nome. */
export const AUDIENCE_SPECIES: readonly { id: string; label: string }[] = [
  {
    id: 'cao',
    get label() {
      return t('campaigns.species.cao');
    },
  },
  {
    id: 'gato',
    get label() {
      return t('campaigns.species.gato');
    },
  },
  {
    id: 'ave',
    get label() {
      return t('campaigns.species.ave');
    },
  },
  {
    id: 'roedor',
    get label() {
      return t('campaigns.species.roedor');
    },
  },
  {
    id: 'reptil',
    get label() {
      return t('campaigns.species.reptil');
    },
  },
  {
    id: 'peixe',
    get label() {
      return t('campaigns.species.peixe');
    },
  },
];

/** Situações de tutor que o filtro aceita. */
export const AUDIENCE_SITUATIONS: readonly { id: string; label: string }[] = [
  {
    id: 'ativo',
    get label() {
      return t('campaigns.situation.ativo');
    },
  },
  {
    id: 'inativo',
    get label() {
      return t('campaigns.situation.inativo');
    },
  },
  {
    id: 'devedor',
    get label() {
      return t('campaigns.situation.devedor');
    },
  },
];

/** Filtro de público lido. */
export interface Audience {
  species?: string | undefined;
  unitId?: number | undefined;
  marketing: boolean;
  situation?: string | undefined;
}

/** Lê o texto do filtro; chaves e valores desconhecidos são ignorados. */
export function parseAudience(filter: string): Audience {
  const audience: Audience = { marketing: false };
  for (const part of filter.split(';')) {
    const [key, value] = part.split('=').map((s) => s.trim()) as [string, string | undefined];
    if (!value) continue;
    if (key === 'especie' && AUDIENCE_SPECIES.some((s) => s.id === value)) audience.species = value;
    else if (key === 'unidade' && /^\d{1,6}$/.test(value)) audience.unitId = Number(value);
    else if (key === 'marketing') audience.marketing = value === '1';
    else if (key === 'situacao' && AUDIENCE_SITUATIONS.some((s) => s.id === value)) audience.situation = value;
  }
  return audience;
}

/** Escreve o filtro no texto da API. */
export function writeAudience(audience: Audience): string {
  const parts: string[] = [];
  if (audience.species) parts.push(`especie=${audience.species}`);
  if (audience.unitId !== undefined) parts.push(`unidade=${audience.unitId}`);
  if (audience.marketing) parts.push('marketing=1');
  if (audience.situation) parts.push(`situacao=${audience.situation}`);
  return parts.join(';');
}

/** O filtro em palavras ("Gatos · só quem aceita e-mail"), para a lista. */
export function describeAudience(audience: Audience, unitName: (id: number) => string | undefined): string {
  const parts: string[] = [];
  parts.push(AUDIENCE_SPECIES.find((s) => s.id === audience.species)?.label ?? t('campaigns.audience.allOwners'));
  if (audience.unitId !== undefined) parts.push(unitName(audience.unitId) ?? t('campaigns.audience.unit', { id: audience.unitId }));
  if (audience.situation) parts.push(AUDIENCE_SITUATIONS.find((s) => s.id === audience.situation)!.label.toLocaleLowerCase(I18n.INSTANCE.locale));
  if (audience.marketing) parts.push(t('campaigns.audience.marketingOnly'));
  return parts.join(' · ');
}
