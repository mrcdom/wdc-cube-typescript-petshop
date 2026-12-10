/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Textos de `tour`: pt-BR (base), en-US e it-IT. As chaves ficam sob `tour.` (ex.: `t('tour.title')`).
 */
import type { Shape } from '../shape';

export const pt = {
  title: 'Boas-vindas à Patas & Cia',
  pageOf: '{page} de {count}',
  previous: '‹ Anterior',
  next: 'Próximo ›',
  start: 'Começar',
  pages: 'Páginas',
  page: 'Página {page}',
  p1: {
    title: 'Tudo da loja num lugar só',
    a: 'Agenda de banho, tosa e consultas, cadastro de tutores e pets, PDV, caixa, estoque e relatórios — para as quatro unidades da rede.',
    b: 'Escolha a unidade no topo; o menu ao lado mostra só o que o seu perfil acessa.',
  },
  p2: {
    title: 'Agenda do dia',
    a: 'Veja o dia ou a semana por profissional, arraste um atendimento para outro horário e acompanhe a situação de cada pet.',
  },
  p3: {
    title: 'Tutores e pets',
    a: 'A ficha do pet reúne vacinas, prontuário, pesagens, fotos e genealogia. A do tutor, os pets e o histórico de compras.',
  },
  p4: {
    title: 'PDV e caixa',
    a: 'Venda produtos e serviços realizados, receba em dinheiro, Pix, cartão ou fiado, e feche o caixa conferindo a contagem.',
  },
  p5: {
    title: 'Painel e relatórios',
    a: 'Monte o seu painel com os cartões que quiser e compartilhe o link: ele abre igual para quem receber.',
    b: 'Os relatórios mostram vendas, serviços, estoque e indicações em gráficos interativos.',
  },
  p6: {
    title: 'Do seu jeito',
    a: 'Em Configurações › Aparência, escolha o tema (claro ou escuro), a densidade, a fonte e o idioma dos componentes.',
    b: 'Na API da demonstração, simule lentidão e falhas do servidor, ou volte aos dados originais.',
  },
};

export const en = {
  title: 'Welcome to Patas & Cia',
  pageOf: '{page} of {count}',
  previous: '‹ Previous',
  next: 'Next ›',
  start: 'Get started',
  pages: 'Pages',
  page: 'Page {page}',
  p1: {
    title: 'The whole store in one place',
    a: 'Grooming and vet appointment schedule, owner and pet records, POS, cash register, stock and reports — for all four stores in the chain.',
    b: 'Choose the store at the top; the side menu shows only what your profile can access.',
  },
  p2: {
    title: 'Today’s schedule',
    a: 'See the day or the week by professional, drag an appointment to another time and follow the status of each pet.',
  },
  p3: {
    title: 'Owners and pets',
    a: 'The pet’s record gathers vaccines, medical record, weigh-ins, photos and pedigree. The owner’s, their pets and purchase history.',
  },
  p4: {
    title: 'POS and cash register',
    a: 'Sell products and completed services, take cash, Pix, card or store credit, and close the cash register checking the count.',
  },
  p5: {
    title: 'Dashboard and reports',
    a: 'Build your dashboard with the cards you want and share the link: it opens the same for whoever receives it.',
    b: 'Reports show sales, services, stock and referrals in interactive charts.',
  },
  p6: {
    title: 'Your way',
    a: 'In Settings › Appearance, choose the theme (light or dark), the density, the font and the language of the components.',
    b: 'In the demo API, simulate server slowness and failures, or go back to the original data.',
  },
} satisfies Shape<typeof pt>;

export const it = {
  title: 'Benvenuto in Patas & Cia',
  pageOf: '{page} di {count}',
  previous: '‹ Precedente',
  next: 'Successivo ›',
  start: 'Inizia',
  pages: 'Pagine',
  page: 'Pagina {page}',
  p1: {
    title: 'Tutto il negozio in un solo posto',
    a: 'Agenda di toelettatura e visite, anagrafica di proprietari e animali, punto vendita, cassa, magazzino e report — per i quattro negozi della catena.',
    b: 'Scegli il negozio in alto; il menu laterale mostra solo ciò a cui il tuo profilo ha accesso.',
  },
  p2: {
    title: 'Agenda del giorno',
    a: 'Guarda il giorno o la settimana per professionista, trascina un appuntamento a un altro orario e segui lo stato di ogni animale.',
  },
  p3: {
    title: 'Proprietari e animali',
    a: 'La scheda dell’animale riunisce vaccini, cartella clinica, pesate, foto e genealogia. Quella del proprietario, gli animali e lo storico degli acquisti.',
  },
  p4: {
    title: 'Punto vendita e cassa',
    a: 'Vendi prodotti e servizi eseguiti, incassa in contanti, Pix, carta o a credito, e chiudi la cassa verificando il conteggio.',
  },
  p5: {
    title: 'Pannello e report',
    a: 'Componi il tuo pannello con le schede che vuoi e condividi il link: si apre uguale per chi lo riceve.',
    b: 'I report mostrano vendite, servizi, magazzino e segnalazioni in grafici interattivi.',
  },
  p6: {
    title: 'A modo tuo',
    a: 'In Impostazioni › Aspetto, scegli il tema (chiaro o scuro), la densità, il carattere e la lingua dei componenti.',
    b: 'Nell’API della demo, simula lentezza e guasti del server, oppure torna ai dati originali.',
  },
} satisfies Shape<typeof pt>;
