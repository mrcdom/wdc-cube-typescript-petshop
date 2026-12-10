/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Textos de `tour`: it-IT. As chaves ficam sob `tour.` (ex.: `t('tour.title')`).
 */
import type { Shape } from '../../shape';
import type { pt } from './pt-BR';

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
