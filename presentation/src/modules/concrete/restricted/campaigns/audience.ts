/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Filtro de público das campanhas: o texto que a API entende (`especie=cao;unidade=1;marketing=1;situacao=ativo`)
 * e as escolhas do formulário.
 */

/** Espécies que o filtro aceita (as da API), com o nome. */
export const AUDIENCE_SPECIES: readonly { id: string; label: string }[] = [
  { id: 'cao', label: 'Cães' },
  { id: 'gato', label: 'Gatos' },
  { id: 'ave', label: 'Aves' },
  { id: 'roedor', label: 'Roedores e coelhos' },
  { id: 'reptil', label: 'Répteis' },
  { id: 'peixe', label: 'Peixes' },
];

/** Situações de tutor que o filtro aceita. */
export const AUDIENCE_SITUATIONS: readonly { id: string; label: string }[] = [
  { id: 'ativo', label: 'Ativos' },
  { id: 'inativo', label: 'Inativos (sem visita há 6 meses)' },
  { id: 'devedor', label: 'Com saldo devedor' },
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
  parts.push(AUDIENCE_SPECIES.find((s) => s.id === audience.species)?.label ?? 'Todos os tutores');
  if (audience.unitId !== undefined) parts.push(unitName(audience.unitId) ?? `unidade ${audience.unitId}`);
  if (audience.situation) parts.push(AUDIENCE_SITUATIONS.find((s) => s.id === audience.situation)!.label.toLowerCase());
  if (audience.marketing) parts.push('só quem aceita e-mail');
  return parts.join(' · ');
}
