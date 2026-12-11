/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Campaigns (12) and the audience filter. The filter is `key=value;key=value` text with the keys
 * `species` (dog, cat...), `unit` (id), `marketing` (1 = only those who opt in) and `situation`
 * (active, inactive, debtor).
 */
import type { Campaign, Customer, CustomerSituation, Pet } from 'petshop-shared-api';
import type { Collections } from '../data/schema';
import { columns, compose, type Text, tx } from './text';

/** Situations, in reading order. */
export const CUSTOMER_SITUATIONS: readonly CustomerSituation[] = ['active', 'inactive', 'debtor'];

/** Parsed audience filter. */
export interface Audience {
  species?: string;
  unitId?: number;
  marketing?: boolean;
  situation?: CustomerSituation;
}

/** Parses the audience filter; unknown keys are ignored. */
export function parseAudience(filter: string): Audience {
  const audience: Audience = {};
  for (const part of filter.split(';')) {
    const [key, value] = part.split('=').map((s) => s.trim()) as [string, string | undefined];
    if (!value) continue;
    if (key === 'species') audience.species = value;
    else if (key === 'unit' && /^\d+$/.test(value)) audience.unitId = Number(value);
    else if (key === 'marketing') audience.marketing = value === '1';
    else if (key === 'situation' && (CUSTOMER_SITUATIONS as readonly string[]).includes(value)) audience.situation = value as CustomerSituation;
  }
  return audience;
}

/** Is the customer in the audience? */
export function inAudience(audience: Audience, customer: Customer, pets: readonly Pet[], situation: () => CustomerSituation): boolean {
  if (audience.unitId !== undefined && customer.unitId !== audience.unitId) return false;
  if (audience.marketing && !customer.marketing) return false;
  if (audience.species && !pets.some((p) => p.speciesId === audience.species)) return false;
  if (audience.situation && situation() !== audience.situation) return false;
  return true;
}

const DEFS: readonly (readonly [title: Text, filter: string, status: Campaign['status'], lead: Text])[] = [
  [
    tx('Bath week: 20% off', 'Semana do banho: 20% off', 'Settimana del bagno: 20% di sconto'),
    'species=dog;marketing=1',
    'sent',
    tx(
      'Your dog deserves a great bath. This week, 20% off all baths.',
      'Seu cão merece um banho caprichado. Nesta semana, 20% de desconto em banhos.',
      'Il tuo cane merita un bagno coi fiocchi. Questa settimana, 20% di sconto sui bagni.',
    ),
  ],
  [
    tx('Rabies vaccination', 'Vacinação antirrábica', 'Vaccinazione antirabbica'),
    'marketing=1',
    'sent',
    tx(
      'Vaccination drive: protect the ones you love. Book now.',
      'Campanha de vacinação: proteja quem você ama. Agende já.',
      'Campagna di vaccinazione: proteggi chi ami. Prenota subito.',
    ),
  ],
  [
    tx('Cats: feline checkup', 'Gatos: check-up felino', 'Gatti: check-up felino'),
    'species=cat;marketing=1',
    'sent',
    tx(
      'Cats hide their symptoms. A yearly checkup makes all the difference.',
      'Gatos escondem sintomas. Um check-up anual faz toda a diferença.',
      'I gatti nascondono i sintomi. Un check-up annuale fa la differenza.',
    ),
  ],
  [
    tx('Pet hotel grand opening — Curitiba', 'Inauguração do hotel pet — Curitiba', 'Inaugurazione del pet hotel — Curitiba'),
    'unit=3;marketing=1',
    'sent',
    tx(
      'Our pet hotel in Curitiba is open! First night 30% off.',
      'Nosso hotel pet em Curitiba abriu! Primeira diária com 30% off.',
      'Il nostro pet hotel a Curitiba ha aperto! Prima notte con il 30% di sconto.',
    ),
  ],
  [
    tx('Premium food: buy 3, pay for 2', 'Ração premium: leve 3, pague 2', 'Cibo premium: prendi 3, paghi 2'),
    'marketing=1',
    'sent',
    tx(
      'Selected premium pet foods on special offer.',
      'Rações premium selecionadas com condição especial.',
      'Alimenti premium selezionati a condizioni speciali.',
    ),
  ],
  [
    tx('We miss you!', 'Saudade de você!', 'Ci manchi!'),
    'marketing=1;situation=inactive',
    'scheduled',
    tx(
      "It's been a while. Come back and get a free nail trim.",
      'Faz tempo que não nos vemos. Volte e ganhe um corte de unhas.',
      'È da tanto che non ci vediamo. Torna a trovarci e ricevi un taglio unghie in omaggio.',
    ),
  ],
  [
    tx('Summer flea protection', 'Antipulgas de verão', 'Antipulci estivo'),
    'species=dog;marketing=1',
    'scheduled',
    tx(
      'Summer is here, and so are the fleas. Protection at a discount.',
      'Verão chegou, e com ele as pulgas. Proteção com desconto.',
      "L'estate è arrivata, e con lei le pulci. Protezione scontata.",
    ),
  ],
  [
    tx("Birds: what's new in feeding", 'Aves: novidades em alimentação', 'Uccelli: novità nell’alimentazione'),
    'species=bird;marketing=1',
    'scheduled',
    tx(
      'New seed mixes for cockatiels and parakeets just arrived.',
      'Chegaram as novas misturas de sementes para calopsitas e periquitos.',
      'Sono arrivati i nuovi mix di semi per calopsiti e pappagallini.',
    ),
  ],
  [
    tx('Full spa in Belo Horizonte', 'Spa completo em Belo Horizonte', 'Spa completa a Belo Horizonte'),
    'unit=4;marketing=1',
    'draft',
    tx(
      'Conditioning, soaking tub bath and lots of love.',
      'Hidratação, banho de ofurô e muito carinho.',
      'Trattamento idratante, bagno in vasca ofurô e tante coccole.',
    ),
  ],
  [
    tx('Loyalty program', 'Programa de fidelidade', 'Programma fedeltà'),
    'marketing=1',
    'draft',
    tx(
      'Every 10 baths, one is free. Check out the program.',
      'A cada 10 banhos, um grátis. Conheça o programa.',
      'Ogni 10 bagni, uno è gratis. Scopri il programma.',
    ),
  ],
  [
    tx('Adoption fair', 'Feira de adoção', 'Giornata delle adozioni'),
    '',
    'draft',
    tx(
      'This Saturday, adoption fair with partner rescue groups at all our stores.',
      'Neste sábado, feira de adoção com ONGs parceiras em todas as unidades.',
      'Questo sabato, giornata delle adozioni con le associazioni partner in tutti i negozi.',
    ),
  ],
  [
    tx('Aquariums: starter kit', 'Aquarismo: kit iniciante', 'Acquari: kit per principianti'),
    'marketing=1',
    'draft',
    tx(
      'Start your aquarium with guidance from people who know.',
      'Comece seu aquário com orientação de quem entende.',
      'Inizia il tuo acquario con i consigli di chi se ne intende.',
    ),
  ],
];

const NEAR_YOU = tx(
  'Patas &amp; Cia — near you, in São Paulo, Campinas, Curitiba and Belo Horizonte.',
  'Patas &amp; Cia — perto de você, em São Paulo, Campinas, Curitiba e Belo Horizonte.',
  'Patas &amp; Cia — vicino a te, a São Paulo, Campinas, Curitiba e Belo Horizonte.',
);

/** Generates the campaigns; sent and scheduled ones carry the computed recipients. */
export function generateCampaigns(
  customers: readonly Customer[],
  petsOf: (customerId: number) => readonly Pet[],
  situationOf: (customer: Customer) => CustomerSituation,
): Collections['campaigns'][] {
  return DEFS.map(([title, filter, status, lead], index) => {
    const audience = parseAudience(filter);
    const recipientIds = status === 'draft' ? [] : customers.filter((c) => inAudience(audience, c, petsOf(c.id), () => situationOf(c))).map((c) => c.id);
    return {
      id: index + 1,
      ...columns('title', title),
      ...columns(
        'html',
        compose((l) => `<h2>${title[l]}</h2><p>${lead[l]}</p><p>${NEAR_YOU[l]}</p>`),
      ),
      bannerId: index + 1,
      audienceFilter: filter,
      recipientIds,
      status,
    };
  });
}
