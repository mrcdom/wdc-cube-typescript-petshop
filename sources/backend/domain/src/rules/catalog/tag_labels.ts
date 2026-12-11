/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { same, tx, type Text } from '../../repo/translated_text';

/** The tags (codes, as the address carries them) and the name of each one. */
export const TAG_LABELS: Record<string, Text> = {
  caes: tx('Dogs', 'Cães', 'Cani'),
  gatos: tx('Cats', 'Gatos', 'Gatti'),
  aves: tx('Birds', 'Aves', 'Uccelli'),
  roedores: tx('Rodents', 'Roedores', 'Roditori'),
  peixes: tx('Fish', 'Peixes', 'Pesci'),
  repteis: tx('Reptiles', 'Répteis', 'Rettili'),
  filhote: tx('Puppy & kitten', 'Filhote', 'Cuccioli'),
  adulto: tx('Adult', 'Adulto', 'Adulto'),
  senior: tx('Senior', 'Sênior', 'Senior'),
  castrados: tx('Neutered', 'Castrados', 'Sterilizzati'),
  premium: same('Premium'),
  'super-premium': tx('Super premium', 'Super premium', 'Super premium'),
  natural: tx('Natural', 'Natural', 'Naturale'),
  hipoalergenico: tx('Hypoallergenic', 'Hipoalergênico', 'Ipoallergenico'),
  'grain-free': tx('Grain free', 'Grain free', 'Senza cereali'),
  'sem-corantes': tx('No artificial colors', 'Sem corantes', 'Senza coloranti'),
  promocao: tx('On sale', 'Promoção', 'In offerta'),
  lancamento: tx('New', 'Lançamento', 'Novità'),
  importado: tx('Imported', 'Importado', 'Importato'),
  eco: tx('Sustainable', 'Sustentável', 'Sostenibile'),
};
