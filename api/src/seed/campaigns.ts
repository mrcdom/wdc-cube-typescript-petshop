/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Campanhas (12) e o filtro de público. O filtro é texto `chave=valor;chave=valor` com as chaves
 * `especie` (cao, gato...), `unidade` (id), `marketing` (1 = só quem aceita) e `situacao`
 * (ativo, inativo, devedor).
 */
import type { Campaign, Customer, Pet } from 'petshop-presentation/domain';

/** Situação de um tutor (calculada; não é campo do cadastro). */
export type CustomerSituation = 'ativo' | 'inativo' | 'devedor';

/** Situações, na ordem de leitura. */
export const CUSTOMER_SITUATIONS: readonly CustomerSituation[] = ['ativo', 'inativo', 'devedor'];

/** Filtro de público lido. */
export interface Audience {
  species?: string;
  unitId?: number;
  marketing?: boolean;
  situation?: CustomerSituation;
}

/** Lê o filtro de público; chaves desconhecidas são ignoradas. */
export function parseAudience(filter: string): Audience {
  const audience: Audience = {};
  for (const part of filter.split(';')) {
    const [key, value] = part.split('=').map((s) => s.trim()) as [string, string | undefined];
    if (!value) continue;
    if (key === 'especie') audience.species = value;
    else if (key === 'unidade' && /^\d+$/.test(value)) audience.unitId = Number(value);
    else if (key === 'marketing') audience.marketing = value === '1';
    else if (key === 'situacao' && (CUSTOMER_SITUATIONS as readonly string[]).includes(value)) audience.situation = value as CustomerSituation;
  }
  return audience;
}

/** O tutor está no público? */
export function inAudience(audience: Audience, customer: Customer, pets: readonly Pet[], situation: () => CustomerSituation): boolean {
  if (audience.unitId !== undefined && customer.unitId !== audience.unitId) return false;
  if (audience.marketing && !customer.marketing) return false;
  if (audience.species && !pets.some((p) => p.speciesId === audience.species)) return false;
  if (audience.situation && situation() !== audience.situation) return false;
  return true;
}

const DEFS: readonly (readonly [title: string, filter: string, status: Campaign['status'], lead: string])[] = [
  ['Semana do banho: 20% off', 'especie=cao;marketing=1', 'enviada', 'Seu cão merece um banho caprichado. Nesta semana, 20% de desconto em banhos.'],
  ['Vacinação antirrábica', 'marketing=1', 'enviada', 'Campanha de vacinação: proteja quem você ama. Agende já.'],
  ['Gatos: check-up felino', 'especie=gato;marketing=1', 'enviada', 'Gatos escondem sintomas. Um check-up anual faz toda a diferença.'],
  ['Inauguração do hotel pet — Curitiba', 'unidade=3;marketing=1', 'enviada', 'Nosso hotel pet em Curitiba abriu! Primeira diária com 30% off.'],
  ['Ração premium: leve 3, pague 2', 'marketing=1', 'enviada', 'Rações premium selecionadas com condição especial.'],
  ['Saudade de você!', 'marketing=1;situacao=inativo', 'agendada', 'Faz tempo que não nos vemos. Volte e ganhe um corte de unhas.'],
  ['Antipulgas de verão', 'especie=cao;marketing=1', 'agendada', 'Verão chegou, e com ele as pulgas. Proteção com desconto.'],
  ['Aves: novidades em alimentação', 'especie=ave;marketing=1', 'agendada', 'Chegaram as novas misturas de sementes para calopsitas e periquitos.'],
  ['Spa completo em Belo Horizonte', 'unidade=4;marketing=1', 'rascunho', 'Hidratação, banho de ofurô e muito carinho.'],
  ['Programa de fidelidade', 'marketing=1', 'rascunho', 'A cada 10 banhos, um grátis. Conheça o programa.'],
  ['Feira de adoção', '', 'rascunho', 'Neste sábado, feira de adoção com ONGs parceiras em todas as unidades.'],
  ['Aquarismo: kit iniciante', 'marketing=1', 'rascunho', 'Comece seu aquário com orientação de quem entende.'],
];

/** Gera as campanhas; as enviadas e agendadas levam os destinatários calculados. */
export function generateCampaigns(customers: readonly Customer[], petsOf: (customerId: number) => readonly Pet[], situationOf: (customer: Customer) => CustomerSituation): Campaign[] {
  return DEFS.map(([title, filter, status, lead], index) => {
    const audience = parseAudience(filter);
    const recipientIds = status === 'rascunho' ? [] : customers.filter((c) => inAudience(audience, c, petsOf(c.id), () => situationOf(c))).map((c) => c.id);
    return {
      id: index + 1,
      title,
      html: `<h2>${title}</h2><p>${lead}</p><p>Patas &amp; Cia — perto de você, em São Paulo, Campinas, Curitiba e Belo Horizonte.</p>`,
      bannerId: index + 1,
      audienceFilter: filter,
      recipientIds,
      status,
    };
  });
}
