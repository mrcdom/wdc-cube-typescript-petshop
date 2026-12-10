/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Catálogo: categorias (60, em 3 níveis, com o modelo da ontologia), fornecedores (80), produtos
 * (5.000), estoque por unidade, pedidos de compra e movimentos de estoque.
 */
import type { Category, Product, PurchaseOrder, StockLevel, StockMovement, Supplier, Unit, User } from 'petshop-presentation/domain';
import { addDays, at, dayNumber } from '../util/dates';
import { normalize, randomCnpj, randomEan } from '../util/text';
import type { SeedContext } from './context';
import type { WithTranslations } from '../store/localized';
import { columns, compose, listColumns, same, tx, type Text } from './text';
import { BRANDS, FIRST_NAMES_F, FIRST_NAMES_M, LAST_NAMES, SUPPLIER_CORES, SUPPLIER_PREFIXES } from './names';

/** Contagens da escala média. */
export const PRODUCT_COUNT = 5000;
export const SUPPLIER_COUNT = 80;

/** As tags (códigos, como o endereço as leva) e o nome de cada uma. */
export const TAG_LABELS: Record<string, Text> = {
  caes: tx('Dogs', 'Cães', 'Cani'), gatos: tx('Cats', 'Gatos', 'Gatti'), aves: tx('Birds', 'Aves', 'Uccelli'),
  roedores: tx('Rodents', 'Roedores', 'Roditori'), peixes: tx('Fish', 'Peixes', 'Pesci'), repteis: tx('Reptiles', 'Répteis', 'Rettili'),
  filhote: tx('Puppy & kitten', 'Filhote', 'Cuccioli'), adulto: tx('Adult', 'Adulto', 'Adulto'), senior: tx('Senior', 'Sênior', 'Senior'),
  castrados: tx('Neutered', 'Castrados', 'Sterilizzati'), premium: same('Premium'), 'super-premium': tx('Super premium', 'Super premium', 'Super premium'),
  natural: tx('Natural', 'Natural', 'Naturale'), hipoalergenico: tx('Hypoallergenic', 'Hipoalergênico', 'Ipoallergenico'),
  'grain-free': tx('Grain free', 'Grain free', 'Senza cereali'), 'sem-corantes': tx('No artificial colors', 'Sem corantes', 'Senza coloranti'),
  promocao: tx('On sale', 'Promoção', 'In offerta'), lancamento: tx('New', 'Lançamento', 'Novità'), importado: tx('Imported', 'Importado', 'Importato'),
  eco: tx('Sustainable', 'Sustentável', 'Sostenibile'),
};
interface Leaf {
  nouns: Text[];
  variants: Text[];
  sizes: Text[];
  /** Preço em centavos (mín., máx.). */
  price: [number, number];
  tags: string[];
  perishable?: boolean;
  /** Peso na distribuição dos 5.000 produtos. */
  weight?: number;
}

interface Node {
  name: Text;
  attributes?: Text[];
  children?: Node[];
  leaf?: Leaf;
}

/** Medidas e contagens: o número segue a escrita de cada idioma (`2,5 kg` → `2.5 kg`; `7 un.` → `7 ct` / `7 pz`). */
function measure(pt: string): Text {
  const words: [RegExp, string, string][] = [
    [/^até /, 'up to ', 'fino a '],
    [/ un\.$/, ' ct', ' pz'],
    [/^nº /, 'No. ', 'n. '],
    [/ comprimidos?$/, ' tablets', ' compresse'],
    [/ cápsulas$/, ' capsules', ' capsule'],
  ];
  let en = pt.replace(/(\d),(\d)/g, '$1.$2');
  let it = pt;
  for (const [re, e, i] of words) {
    en = en.replace(re, e);
    it = it.replace(re, i);
  }
  if (pt === '1 comprimido') return tx('1 tablet', pt, '1 compressa');
  return tx(en, pt, it);
}
const measures = (list: string[]): Text[] => list.map(measure);

/** Tamanhos P/M/G (e os de roupa). */
const SIZE: Record<string, Text> = {
  PP: tx('XS', 'PP', 'XS'), P: tx('S', 'P', 'S'), M: same('M'), G: tx('L', 'G', 'L'), GG: tx('XL', 'GG', 'XL'),
  'Kit 3': tx('3-Pack', 'Kit 3', 'Confezione da 3'), Kit: same('Kit'), Unidade: tx('Single', 'Unidade', 'Singolo'),
};
const sizes = (list: string[]): Text[] => list.map((s) => SIZE[s] ?? measure(s));

const FLAVORS = [
  tx('Chicken', 'Frango', 'Pollo'), tx('Beef', 'Carne', 'Manzo'), tx('Salmon', 'Salmão', 'Salmone'), tx('Lamb', 'Cordeiro', 'Agnello'),
  tx('Chicken & Rice', 'Frango e arroz', 'Pollo e riso'), tx('Fish', 'Peixe', 'Pesce'), tx('Vegetables', 'Vegetais', 'Verdure'), tx('Turkey', 'Peru', 'Tacchino'),
];
const FOOD_SIZES = measures(['1 kg', '2,5 kg', '3 kg', '7,5 kg', '10,1 kg', '15 kg', '20 kg']);
const COLORS = [
  tx('Blue', 'Azul', 'Blu'), tx('Red', 'Vermelho', 'Rosso'), tx('Black', 'Preto', 'Nero'), tx('Pink', 'Rosa', 'Rosa'), tx('Green', 'Verde', 'Verde'),
  tx('Yellow', 'Amarelo', 'Giallo'), tx('Orange', 'Laranja', 'Arancione'), tx('Purple', 'Roxo', 'Viola'), tx('Patterned', 'Estampado', 'Fantasia'),
];
const GARMENT_SIZES = sizes(['PP', 'P', 'M', 'G', 'GG']);
const SML = sizes(['P', 'M', 'G']);
const HOUSE_SIZES = measures(['nº 1', 'nº 2', 'nº 3', 'nº 4']);

const food = (nouns: Text[], tags: string[], weight = 3): Leaf => ({ nouns, variants: FLAVORS, sizes: FOOD_SIZES, price: [3500, 42000], tags, perishable: true, weight });
const wet = (species: string): Leaf => ({
  nouns: [tx('Pouch', 'Sachê', 'Bustina'), tx('Pâté', 'Patê', 'Paté'), tx('Can', 'Lata', 'Lattina'), tx('Wet Food', 'Ração úmida', 'Umido')],
  variants: FLAVORS, sizes: measures(['85 g', '100 g', '280 g', '400 g']), price: [350, 1800], tags: [species], perishable: true, weight: 3,
});
const goods = (nouns: Text[], variants: Text[], sizes: Text[], price: [number, number], tags: string[], weight = 2, perishable = false): Leaf => ({ nouns, variants, sizes, price, tags, perishable, weight });

const TREE: Node[] = [
  { name: tx('Food', 'Alimentação', 'Alimentazione'), attributes: [tx('Species', 'Espécie', 'Specie'), tx('Life Stage', 'Fase da vida', 'Fase di vita'), tx('Net Weight', 'Peso líquido', 'Peso netto'), tx('Flavor', 'Sabor', 'Gusto')], children: [
    { name: tx('Dog Food', 'Ração para cães', 'Crocchette per cani'), attributes: [tx('Breed Size', 'Porte', 'Taglia')], children: [
      { name: tx('Puppy Food', 'Ração para cães filhotes', 'Crocchette per cuccioli'), leaf: food([tx('Puppy Food', 'Ração Filhotes', 'Crocchette Cuccioli'), tx('Puppy Formula', 'Ração Puppy', 'Crocchette Puppy')], ['caes', 'filhote']) },
      { name: tx('Adult Dog Food', 'Ração para cães adultos', 'Crocchette per cani adulti'), leaf: food([tx('Adult Formula', 'Ração Adultos', 'Crocchette Adult'), tx('Small Breed Formula', 'Ração Raças Pequenas', 'Crocchette Taglia Piccola'), tx('Large Breed Formula', 'Ração Raças Grandes', 'Crocchette Taglia Grande')], ['caes', 'adulto'], 5) },
      { name: tx('Senior Dog Food', 'Ração para cães sênior', 'Crocchette per cani anziani'), leaf: food([tx('Senior 7+ Formula', 'Ração Sênior 7+', 'Crocchette Senior 7+'), tx('Mature Formula', 'Ração Maturidade', 'Crocchette Mature')], ['caes', 'senior']) },
      { name: tx('Light Dog Food', 'Ração light para cães', 'Crocchette light per cani'), leaf: food([tx('Light Formula', 'Ração Light', 'Crocchette Light'), tx('Weight Control Formula', 'Ração Controle de Peso', 'Crocchette Controllo Peso')], ['caes', 'adulto']) },
      { name: tx('Wet Dog Food', 'Alimento úmido para cães', 'Umido per cani'), leaf: wet('caes') },
    ] },
    { name: tx('Cat Food', 'Ração para gatos', 'Crocchette per gatti'), children: [
      { name: tx('Kitten Food', 'Ração para gatos filhotes', 'Crocchette per gattini'), leaf: food([tx('Kitten Formula', 'Ração Kitten', 'Crocchette Kitten'), tx('Kitten Food', 'Ração Filhotes', 'Crocchette Gattini')], ['gatos', 'filhote']) },
      { name: tx('Adult Cat Food', 'Ração para gatos adultos', 'Crocchette per gatti adulti'), leaf: food([tx('Adult Formula', 'Ração Adultos', 'Crocchette Adult'), tx('Indoor Formula', 'Ração Indoor', 'Crocchette Indoor')], ['gatos', 'adulto'], 4) },
      { name: tx('Neutered Cat Food', 'Ração para gatos castrados', 'Crocchette per gatti sterilizzati'), leaf: food([tx('Neutered Formula', 'Ração Castrados', 'Crocchette Sterilizzati'), tx('Sterilized Formula', 'Ração Sterilized', 'Crocchette Sterilized')], ['gatos', 'castrados']) },
      { name: tx('Wet Cat Food', 'Alimento úmido para gatos', 'Umido per gatti'), leaf: wet('gatos') },
    ] },
    { name: tx('Treats', 'Petiscos', 'Snack'), children: [
      { name: tx('Jerky Treats', 'Bifinhos', 'Bocconcini'), leaf: goods([tx('Jerky Bites', 'Bifinho', 'Bocconcino'), tx('Jerky Sticks', 'Palito', 'Stick'), tx('Jerky Strips', 'Tirinhas', 'Striscioline')], FLAVORS, measures(['60 g', '250 g', '500 g']), [690, 3990], ['caes'], 2, true) },
      { name: tx('Bones & Chews', 'Ossos e mastigáveis', 'Ossi e masticativi'), leaf: goods([tx('Knotted Bone', 'Osso Nó', 'Osso Annodato'), tx('Pressed Bone', 'Osso Prensado', 'Osso Pressato'), tx('Dental Chew', 'Mastigável Dental', 'Masticativo Dentale'), tx('Beef Hoof', 'Casco Bovino', 'Zoccolo Bovino')], [tx('Natural', 'Natural', 'Naturale'), tx('Smoked', 'Defumado', 'Affumicato'), tx('Mint', 'Menta', 'Menta')], sizes(['P', 'M', 'G', 'Kit 3']), [490, 4990], ['caes'], 2, true) },
      { name: tx('Cat Treats', 'Petiscos para gatos', 'Snack per gatti'), leaf: goods([tx('Crunchy Treat', 'Petisco Crocante', 'Snack Croccante'), tx('Lickable Cream', 'Creme Lambível', 'Crema da Leccare'), tx('Dental Snack', 'Snack Dental', 'Snack Dentale')], FLAVORS, measures(['40 g', '60 g', '4 x 15 g']), [590, 2490], ['gatos'], 2, true) },
    ] },
    { name: tx('Food for Other Pets', 'Alimentação de outras espécies', 'Alimentazione per altri animali'), children: [
      { name: tx('Bird Food', 'Alimento para aves', 'Mangime per uccelli'), leaf: goods([tx('Seed Mix', 'Mistura de Sementes', 'Miscela di Semi'), tx('Egg Food', 'Farinhada', 'Pastoncino'), tx('Pellets', 'Ração Extrusada', 'Estruso'), tx('Seed Stick', 'Bastão de Sementes', 'Stick di Semi')], [tx('Cockatiel', 'Calopsita', 'Calopsite'), tx('Parakeet', 'Periquito', 'Pappagallino'), tx('Canary', 'Canário', 'Canarino'), tx('Parrot', 'Papagaio', 'Pappagallo')], measures(['500 g', '1 kg', '5 kg']), [890, 8990], ['aves'], 1, true) },
      { name: tx('Small Animal Food', 'Alimento para roedores', 'Alimento per roditori'), leaf: goods([tx('Pellets', 'Ração', 'Pellet'), tx('Hay', 'Feno', 'Fieno'), tx('Veggie Mix', 'Mix de Vegetais', 'Mix di Verdure'), tx('Treat', 'Petisco', 'Snack')], [tx('Hamster', 'Hamster', 'Criceto'), tx('Rabbit', 'Coelho', 'Coniglio'), tx('Guinea Pig', 'Porquinho-da-índia', 'Porcellino d’India'), tx('Chinchilla', 'Chinchila', 'Cincillà')], measures(['500 g', '1,5 kg', '3 kg']), [990, 7990], ['roedores'], 1, true) },
      { name: tx('Fish Food', 'Alimento para peixes', 'Mangime per pesci'), leaf: goods([tx('Flake Food', 'Ração em Flocos', 'Mangime in Scaglie'), tx('Granules', 'Ração Granulada', 'Mangime Granulare'), tx('Bottom Tablets', 'Pastilha de Fundo', 'Pastiglie da Fondo')], [tx('Tropical', 'Tropicais', 'Tropicali'), tx('Goldfish', 'Kinguio', 'Pesci Rossi'), tx('Betta', 'Betta', 'Betta'), tx('Marine', 'Marinhos', 'Marini')], measures(['20 g', '50 g', '120 g']), [790, 5990], ['peixes'], 1, true) },
      { name: tx('Reptile Food', 'Alimento para répteis', 'Alimento per rettili'), leaf: goods([tx('Pellets', 'Ração', 'Pellet'), tx('Dried Crickets', 'Grilo Desidratado', 'Grilli Essiccati'), tx('Mealworms', 'Tenébrio', 'Tarme della Farina')], [tx('Turtles', 'Tartarugas', 'Tartarughe acquatiche'), tx('Lizards', 'Lagartos', 'Lucertole'), tx('Tortoises', 'Jabutis', 'Testuggini')], measures(['50 g', '150 g', '300 g']), [1490, 6990], ['repteis'], 1, true) },
    ] },
  ] },
  { name: tx('Grooming & Hygiene', 'Higiene e beleza', 'Igiene e bellezza'), attributes: [tx('Species', 'Espécie', 'Specie'), tx('Volume', 'Volume', 'Volume')], children: [
    { name: tx('Bath', 'Banho', 'Bagno'), leaf: goods([tx('Shampoo', 'Shampoo', 'Shampoo'), tx('Conditioner', 'Condicionador', 'Balsamo'), tx('2-in-1 Shampoo', 'Shampoo 2 em 1', 'Shampoo 2 in 1'), tx('Dry Shampoo', 'Shampoo a Seco', 'Shampoo Secco')], [tx('Neutral', 'Neutro', 'Neutro'), tx('Light Coats', 'Pelos Claros', 'Manto Chiaro'), tx('Dark Coats', 'Pelos Escuros', 'Manto Scuro'), tx('Flea Control', 'Antipulgas', 'Antipulci'), tx('Hypoallergenic', 'Hipoalergênico', 'Ipoallergenico'), tx('Puppy & Kitten', 'Filhotes', 'Cuccioli')], measures(['250 ml', '500 ml', '5 L']), [1290, 12990], ['caes', 'gatos'], 3) },
    { name: tx('Pads & Litter', 'Tapetes e areias', 'Tappetini e lettiere'), children: [
      { name: tx('Potty Pads', 'Tapetes higiênicos', 'Tappetini igienici'), leaf: goods([tx('Potty Pad', 'Tapete Higiênico', 'Tappetino Igienico'), tx('Washable Pad', 'Tapete Lavável', 'Tappetino Lavabile')], [tx('Lavender', 'Lavanda', 'Lavanda'), tx('Unscented', 'Neutro', 'Neutro'), tx('Activated Charcoal', 'Carvão Ativado', 'Carbone Attivo')], measures(['7 un.', '30 un.', '50 un.', '80 un.']), [1990, 15990], ['caes'], 2) },
      { name: tx('Cat Litter', 'Areia sanitária', 'Lettiera'), leaf: goods([tx('Clumping Litter', 'Areia Higiênica', 'Lettiera Agglomerante'), tx('Litter Pellets', 'Granulado Sanitário', 'Lettiera in Pellet'), tx('Silica Litter', 'Sílica', 'Lettiera al Silicio')], [tx('Fine Grain', 'Grãos Finos', 'Grana Fine'), tx('Coarse Grain', 'Grãos Grossos', 'Grana Grossa'), tx('Scented', 'Perfumada', 'Profumata'), tx('Biodegradable', 'Biodegradável', 'Biodegradabile')], measures(['2 kg', '4 kg', '12 kg']), [1290, 8990], ['gatos'], 2) },
    ] },
    { name: tx('Care', 'Cuidados', 'Cura'), children: [
      { name: tx('Brushes & Combs', 'Escovas e pentes', 'Spazzole e pettini'), leaf: goods([tx('Slicker Brush', 'Escova Rasqueadeira', 'Cardatore'), tx('Fine Comb', 'Pente Fino', 'Pettine a Denti Fitti'), tx('Grooming Glove', 'Luva Tira-pelos', 'Guanto Togli-pelo'), tx('Double-Sided Brush', 'Escova Dupla', 'Spazzola Doppia')], COLORS, SML, [1490, 8990], ['caes', 'gatos'], 1) },
      { name: tx('Nail Clippers', 'Cortadores de unha', 'Tagliaunghie'), leaf: goods([tx('Nail Clipper', 'Cortador de Unhas', 'Tagliaunghie'), tx('Nail Grinder', 'Lixa Elétrica', 'Lima Elettrica'), tx('Nail Pliers', 'Alicate', 'Tronchesino')], [tx('Stainless Steel', 'Inox', 'Inox'), tx('With Lock', 'Com Trava', 'con Blocco'), tx('Professional', 'Profissional', 'Professionale')], SML, [1990, 11990], ['caes', 'gatos'], 1) },
      { name: tx('Dental Care', 'Higiene bucal', 'Igiene orale'), leaf: goods([tx('Toothpaste', 'Creme Dental', 'Dentifricio'), tx('Toothbrush Kit', 'Kit Escova Dental', 'Kit Spazzolino'), tx('Breath Spray', 'Spray Bucal', 'Spray Orale'), tx('Water Additive', 'Solução para Água', 'Additivo per Acqua')], [tx('Mint', 'Menta', 'Menta'), tx('Beef', 'Carne', 'Manzo'), tx('Chicken', 'Frango', 'Pollo'), tx('Unflavored', 'Neutro', 'Neutro')], sizes(['60 g', '120 ml', 'Kit']), [990, 4990], ['caes', 'gatos'], 1) },
      { name: tx('Colognes & Fragrances', 'Perfumes e colônias', 'Profumi e colonie'), leaf: goods([tx('Cologne', 'Colônia', 'Colonia'), tx('Fragrance', 'Perfume', 'Profumo'), tx('Detangling Spray', 'Spray Desembaraçante', 'Spray Districante')], [tx('Baby Powder', 'Talco', 'Talco'), tx('Berries', 'Frutas Vermelhas', 'Frutti Rossi'), tx('Vanilla', 'Baunilha', 'Vaniglia'), tx('Lavender', 'Lavanda', 'Lavanda')], measures(['60 ml', '120 ml', '500 ml']), [1490, 6990], ['caes', 'gatos'], 1) },
    ] },
  ] },
  { name: tx('Health', 'Saúde', 'Salute'), attributes: [tx('Species', 'Espécie', 'Specie'), tx('Active Ingredient', 'Princípio ativo', 'Principio attivo'), tx('Pet Weight', 'Peso do animal', 'Peso dell’animale')], children: [
    { name: tx('Flea & Tick', 'Antipulgas e carrapatos', 'Antiparassitari pulci e zecche'), leaf: goods([tx('Flea Chewable', 'Comprimido Antipulgas', 'Compressa Antipulci'), tx('Spot-On', 'Pipeta', 'Pipetta'), tx('Flea Collar', 'Coleira Antipulgas', 'Collare Antipulci'), tx('Antiparasitic Spray', 'Spray Antiparasitário', 'Spray Antiparassitario')], [tx('Up to 10 kg', 'Até 10 kg', 'Fino a 10 kg'), tx('10 to 25 kg', '10 a 25 kg', 'Da 10 a 25 kg'), tx('25 to 40 kg', '25 a 40 kg', 'Da 25 a 40 kg'), tx('Cats', 'Gatos', 'Gatti')], measures(['1 un.', '3 un.']), [3990, 29990], ['caes', 'gatos'], 3, true) },
    { name: tx('Dewormers', 'Vermífugos', 'Vermifughi'), leaf: goods([tx('Dewormer', 'Vermífugo', 'Vermifugo'), tx('Dewormer Suspension', 'Suspensão Vermífuga', 'Vermifugo in Sospensione'), tx('Dewormer Paste', 'Pasta Vermífuga', 'Vermifugo in Pasta')], [tx('Dogs', 'Cães', 'Cani'), tx('Cats', 'Gatos', 'Gatti'), tx('Puppies & Kittens', 'Filhotes', 'Cuccioli')], measures(['1 comprimido', '4 comprimidos', '20 ml']), [1490, 8990], ['caes', 'gatos'], 2, true) },
    { name: tx('Supplements', 'Suplementos', 'Integratori'), leaf: goods([tx('Multivitamin', 'Suplemento Vitamínico', 'Integratore Vitaminico'), tx('Omega-3', 'Ômega 3', 'Omega 3'), tx('Joint Support', 'Condroprotetor', 'Condroprotettore'), tx('Probiotic', 'Probiótico', 'Probiotico')], [tx('Skin & Coat', 'Pelagem', 'Pelo'), tx('Joints', 'Articulações', 'Articolazioni'), tx('Immunity', 'Imunidade', 'Immunità'), tx('Digestion', 'Digestão', 'Digestione')], measures(['30 cápsulas', '60 cápsulas', '120 ml']), [3990, 18990], ['caes', 'gatos'], 2, true) },
    { name: tx('Medications', 'Medicamentos', 'Farmaci'), leaf: goods([tx('Anti-inflammatory', 'Anti-inflamatório', 'Antinfiammatorio'), tx('Antibiotic', 'Antibiótico', 'Antibiotico'), tx('Healing Ointment', 'Pomada Cicatrizante', 'Pomata Cicatrizzante'), tx('Eye Drops', 'Colírio', 'Collirio'), tx('Ear Cleaner', 'Solução Otológica', 'Soluzione Auricolare')], [tx('Veterinary', 'Veterinário', 'Veterinario'), tx('Topical', 'Uso Tópico', 'Uso Topico'), tx('Oral', 'Uso Oral', 'Uso Orale')], measures(['10 ml', '20 g', '14 comprimidos']), [1990, 15990], ['caes', 'gatos'], 2, true) },
  ] },
  { name: tx('Accessories', 'Acessórios', 'Accessori'), attributes: [tx('Material', 'Material', 'Materiale'), tx('Color', 'Cor', 'Colore'), tx('Size', 'Tamanho', 'Taglia')], children: [
    { name: tx('Walking', 'Passeio', 'Passeggio'), children: [
      { name: tx('Collars', 'Coleiras', 'Collari'), leaf: goods([tx('Nylon Collar', 'Coleira de Nylon', 'Collare in Nylon'), tx('Leather Collar', 'Coleira de Couro', 'Collare in Pelle'), tx('Reflective Collar', 'Coleira Refletiva', 'Collare Riflettente'), tx('Collar with ID Tag', 'Coleira com Plaquinha', 'Collare con Medaglietta')], COLORS, GARMENT_SIZES, [1990, 8990], ['caes'], 2) },
      { name: tx('Leashes', 'Guias', 'Guinzagli'), leaf: goods([tx('Nylon Leash', 'Guia de Nylon', 'Guinzaglio in Nylon'), tx('Retractable Leash', 'Guia Retrátil', 'Guinzaglio Allungabile'), tx('Double Leash', 'Guia Dupla', 'Guinzaglio Doppio'), tx('Rope Leash', 'Guia de Corda', 'Guinzaglio in Corda')], COLORS, measures(['1,2 m', '3 m', '5 m']), [2490, 14990], ['caes'], 2) },
      { name: tx('Harnesses', 'Peitorais', 'Pettorine'), leaf: goods([tx('No-Pull Harness', 'Peitoral Anti-puxão', 'Pettorina Antitiro'), tx('Padded Harness', 'Peitoral Acolchoado', 'Pettorina Imbottita'), tx('H-Harness', 'Peitoral H', 'Pettorina ad H')], COLORS, GARMENT_SIZES, [3990, 15990], ['caes', 'gatos'], 2) },
    ] },
    { name: tx('Comfort', 'Conforto', 'Comfort'), children: [
      { name: tx('Beds', 'Camas', 'Cucce'), leaf: goods([tx('Round Bed', 'Cama Redonda', 'Cuccia Rotonda'), tx('Rectangular Bed', 'Cama Retangular', 'Cuccia Rettangolare'), tx('Cushion', 'Almofada', 'Cuscino'), tx('Orthopedic Bed', 'Cama Ortopédica', 'Cuccia Ortopedica'), tx('Cave Bed', 'Toca', 'Cuccia Igloo')], [tx('Gray', 'Cinza', 'Grigio'), tx('Beige', 'Bege', 'Beige'), tx('Blue', 'Azul', 'Blu'), tx('Pink', 'Rosa', 'Rosa'), tx('Patterned', 'Estampada', 'Fantasia')], sizes(['P', 'M', 'G', 'GG']), [5990, 39990], ['caes', 'gatos'], 2) },
      { name: tx('Dog Houses', 'Casinhas', 'Casette'), leaf: goods([tx('Plastic Dog House', 'Casinha Plástica', 'Casetta in Plastica'), tx('Wooden Dog House', 'Casinha de Madeira', 'Casetta in Legno'), tx('Igloo Dog House', 'Casinha Iglu', 'Casetta Igloo')], [tx('Blue', 'Azul', 'Blu'), tx('Green', 'Verde', 'Verde'), tx('Natural', 'Natural', 'Naturale'), tx('Beige', 'Bege', 'Beige')], HOUSE_SIZES, [8990, 59990], ['caes'], 1) },
    ] },
    { name: tx('Bowls & Fountains', 'Comedouros e bebedouros', 'Ciotole e fontanelle'), leaf: goods([tx('Stainless Steel Bowl', 'Comedouro Inox', 'Ciotola Inox'), tx('Slow Feeder', 'Comedouro Lento', 'Ciotola Antingozzo'), tx('Water Fountain', 'Bebedouro Fonte', 'Fontanella'), tx('Elevated Bowl', 'Comedouro Elevado', 'Ciotola Rialzata'), tx('Automatic Feeder', 'Comedouro Automático', 'Distributore Automatico')], COLORS, measures(['300 ml', '700 ml', '1,9 L']), [1490, 29990], ['caes', 'gatos'], 2) },
    { name: tx('Travel', 'Transporte', 'Trasporto'), leaf: goods([tx('Pet Carrier', 'Caixa de Transporte', 'Trasportino'), tx('Carrier Bag', 'Bolsa de Transporte', 'Borsa da Trasporto'), tx('Pet Backpack', 'Mochila Pet', 'Zaino per Animali'), tx('Car Seat Belt', 'Cinto de Segurança', 'Cintura di Sicurezza')], [tx('Gray', 'Cinza', 'Grigio'), tx('Blue', 'Azul', 'Blu'), tx('Pink', 'Rosa', 'Rosa'), tx('Black', 'Preto', 'Nero')], HOUSE_SIZES, [4990, 34990], ['caes', 'gatos'], 2) },
    { name: tx('Apparel', 'Roupas', 'Abbigliamento'), leaf: goods([tx('T-Shirt', 'Camiseta', 'Maglietta'), tx('Hoodie', 'Moletom', 'Felpa'), tx('Raincoat', 'Capa de Chuva', 'Impermeabile'), tx('Recovery Suit', 'Roupa Cirúrgica', 'Body Post-operatorio'), tx('Bandana', 'Bandana', 'Bandana')], COLORS, GARMENT_SIZES, [2490, 9990], ['caes', 'gatos'], 2) },
  ] },
  { name: tx('Toys', 'Brinquedos', 'Giochi'), attributes: [tx('Material', 'Material', 'Materiale'), tx('Species', 'Espécie', 'Specie')], children: [
    { name: tx('Dog Toys', 'Brinquedos para cães', 'Giochi per cani'), children: [
      { name: tx('Chew Toys', 'Mordedores', 'Giochi da masticare'), leaf: goods([tx('Rubber Chew Toy', 'Mordedor de Borracha', 'Masticabile in Gomma'), tx('Rope Toy', 'Mordedor de Corda', 'Corda da Masticare'), tx('Treat-Dispensing Toy', 'Mordedor Recheável', 'Gioco Porta-premietti')], COLORS, SML, [1290, 7990], ['caes'], 2) },
      { name: tx('Balls', 'Bolinhas', 'Palline'), leaf: goods([tx('Tennis Ball', 'Bolinha de Tênis', 'Pallina da Tennis'), tx('Solid Ball', 'Bola Maciça', 'Palla Piena'), tx('Bell Ball', 'Bola com Guizo', 'Palla con Sonaglio'), tx('Interactive Ball', 'Bola Interativa', 'Palla Interattiva')], COLORS, sizes(['Unidade', 'Kit 3']), [790, 5990], ['caes'], 2) },
      { name: tx('Plush Toys', 'Pelúcias', 'Peluche'), leaf: goods([tx('Plush Bone', 'Pelúcia Osso', 'Peluche Osso'), tx('Plush Duck', 'Pelúcia Patinho', 'Peluche Paperella'), tx('Plush Pig', 'Pelúcia Porquinho', 'Peluche Maialino'), tx('Plush Fox', 'Pelúcia Raposa', 'Peluche Volpe')], [tx('Squeaky', 'Com Apito', 'con Squittio'), tx('No Squeaker', 'Sem Apito', 'senza Squittio')], SML, [1990, 6990], ['caes'], 1) },
    ] },
    { name: tx('Cat Toys', 'Brinquedos para gatos', 'Giochi per gatti'), children: [
      { name: tx('Scratchers', 'Arranhadores', 'Tiragraffi'), leaf: goods([tx('Scratching Post', 'Arranhador Poste', 'Tiragraffi a Colonna'), tx('Cardboard Scratcher', 'Arranhador de Papelão', 'Tiragraffi in Cartone'), tx('Cat Tree', 'Torre para Gatos', 'Albero per Gatti'), tx('Scratcher Bed', 'Arranhador Cama', 'Tiragraffi Cuccia')], [tx('Beige', 'Bege', 'Beige'), tx('Gray', 'Cinza', 'Grigio'), tx('Natural', 'Natural', 'Naturale')], SML, [2990, 49990], ['gatos'], 2) },
      { name: tx('Wands & Mice', 'Varinhas e ratinhos', 'Canne e topini'), leaf: goods([tx('Feather Wand', 'Varinha com Penas', 'Canna con Piume'), tx('Plush Mouse', 'Ratinho de Pelúcia', 'Topino di Peluche'), tx('Catnip Ball', 'Bolinha de Catnip', 'Pallina all’Erba Gatta'), tx('Cat Tunnel', 'Túnel', 'Tunnel')], COLORS, sizes(['Unidade', 'Kit 3']), [690, 5990], ['gatos'], 2) },
    ] },
  ] },
  { name: tx('Aquarium & Terrarium', 'Aquarismo e terrarismo', 'Acquari e terrari'), attributes: [tx('Volume', 'Volume', 'Volume'), tx('Voltage', 'Voltagem', 'Tensione')], children: [
    { name: tx('Aquariums', 'Aquários', 'Acquari'), leaf: goods([tx('Aquarium', 'Aquário', 'Acquario'), tx('Curved Aquarium', 'Aquário Curvo', 'Acquario Curvo'), tx('Betta Tank', 'Beteira', 'Vasca per Betta'), tx('Aquarium Kit', 'Kit Aquário', 'Kit Acquario')], [tx('Glass', 'Vidro', 'Vetro'), tx('Acrylic', 'Acrílico', 'Acrilico'), tx('With Lid', 'Com Tampa', 'con Coperchio')], measures(['5 L', '20 L', '60 L', '120 L']), [3990, 89990], ['peixes'], 1) },
    { name: tx('Filters & Pumps', 'Filtros e bombas', 'Filtri e pompe'), leaf: goods([tx('Canister Filter', 'Filtro Externo', 'Filtro Esterno'), tx('Internal Filter', 'Filtro Interno', 'Filtro Interno'), tx('Air Pump', 'Bomba de Ar', 'Pompa d’Aria'), tx('Heater', 'Termostato', 'Termoriscaldatore')], [same('110 V'), same('220 V'), tx('Dual Voltage', 'Bivolt', 'Doppia Tensione')], measures(['até 50 L', 'até 150 L', 'até 300 L']), [2990, 39990], ['peixes'], 1) },
    { name: tx('Terrariums', 'Terrários', 'Terrari'), leaf: goods([tx('Terrarium', 'Terrário', 'Terrario'), tx('UVB Bulb', 'Lâmpada UVB', 'Lampada UVB'), tx('Heat Mat', 'Placa Aquecedora', 'Tappetino Riscaldante'), tx('Substrate', 'Substrato', 'Substrato')], [tx('Glass', 'Vidro', 'Vetro'), tx('Desert', 'Deserto', 'Desertico'), tx('Tropical', 'Tropical', 'Tropicale')], SML, [2990, 69990], ['repteis'], 1) },
    { name: tx('Cages & Aviaries', 'Gaiolas e viveiros', 'Gabbie e voliere'), leaf: goods([tx('Cage', 'Gaiola', 'Gabbia'), tx('Aviary', 'Viveiro', 'Voliera'), tx('Perch', 'Poleiro', 'Posatoio'), tx('Bird Waterer', 'Bebedouro para Aves', 'Abbeveratoio per Uccelli'), tx('Small Animal Hideout', 'Casinha para Roedor', 'Casetta per Roditori')], [tx('Painted', 'Pintada', 'Verniciata'), tx('Galvanized', 'Galvanizada', 'Zincata'), tx('Stainless Steel', 'Inox', 'Inox')], SML, [1990, 49990], ['aves', 'roedores'], 1) },
  ] },
];

/** Relações da ontologia entre categorias (pelos nomes). */
const RELATIONS: readonly (readonly [string, 'e_um' | 'compativel_com', string])[] = [
  ['Alimento úmido para cães', 'compativel_com', 'Comedouros e bebedouros'],
  ['Ração para cães filhotes', 'compativel_com', 'Vermífugos'],
  ['Areia sanitária', 'compativel_com', 'Ração para gatos adultos'],
  ['Antipulgas e carrapatos', 'compativel_com', 'Banho'],
  ['Coleiras', 'compativel_com', 'Guias'],
  ['Peitorais', 'compativel_com', 'Guias'],
  ['Filtros e bombas', 'compativel_com', 'Aquários'],
  ['Alimento para peixes', 'compativel_com', 'Aquários'],
  ['Alimento para aves', 'compativel_com', 'Gaiolas e viveiros'],
  ['Alimento para répteis', 'compativel_com', 'Terrários'],
  ['Petiscos para gatos', 'e_um', 'Petiscos'],
  ['Arranhadores', 'compativel_com', 'Varinhas e ratinhos'],
];

/** Categoria com a definição dos produtos da folha (só na geração). */
export type CategorySeed = WithTranslations<Category, 'name' | 'attributes'> & { leaf?: Leaf };

/** Gera as categorias (ids na ordem de percurso). */
export function generateCategories(): Category[] {
  const list: CategorySeed[] = [];
  const walk = (nodes: Node[], parentId: number | null) => {
    for (const node of nodes) {
      const category: CategorySeed = { id: list.length + 1, parentId, ...columns('name', node.name), ...listColumns('attributes', node.attributes ?? []), relations: [] };
      if (node.leaf) category.leaf = node.leaf;
      list.push(category);
      if (node.children) walk(node.children, category.id);
    }
  };
  walk(TREE, null);
  // as relações citam os nomes em português
  const byName = new Map(list.map((c) => [c.name_pt!, c]));
  for (const [from, kind, to] of RELATIONS) byName.get(from)!.relations.push({ kind, targetId: byName.get(to)!.id });
  return list;
}

/** Tira a definição de geração (só fica o registro do contrato). */
export function stripLeaf(categories: readonly CategorySeed[]): Category[] {
  return categories.map(({ leaf: _leaf, ...category }) => category);
}

/** Gera os fornecedores, cada um com 1 ou 2 categorias raiz de especialidade. */
export function generateSuppliers(ctx: SeedContext, roots: readonly number[]): { suppliers: Supplier[]; specialties: Map<number, number[]> } {
  const rng = ctx.rng('fornecedores');
  const suppliers: Supplier[] = [];
  const specialties = new Map<number, number[]>();
  const names = new Set<string>();
  for (let id = 1; id <= SUPPLIER_COUNT; id++) {
    let name: string;
    do name = `${rng.pick(SUPPLIER_PREFIXES)} ${rng.pick(SUPPLIER_CORES)} ${rng.pick(['Ltda', 'S.A.', 'Eireli', 'Ltda ME'])}`;
    while (names.has(name));
    names.add(name);
    const slug = normalize(name.split(' ')[1]!).replace(/[^a-z]/g, '');
    const contacts = Array.from({ length: rng.int(1, 3) }, () => {
      const first = rng.pick(rng.chance(0.5) ? FIRST_NAMES_F : FIRST_NAMES_M);
      return { name: `${first} ${rng.pick(LAST_NAMES)}`, phone: `${rng.pick(['11', '19', '41', '31', '21', '51'])}3${rng.digits(7)}`, email: `${normalize(first).replace(/[^a-z]/g, '')}@${slug}${id}.example` };
    });
    suppliers.push({ id, name, cnpj: randomCnpj(rng), contacts, leadDays: rng.pick([2, 3, 5, 7, 10, 15]) });
    specialties.set(id, rng.sample(roots, rng.int(1, 2)));
  }
  return { suppliers, specialties };
}

/** Gera os produtos nas categorias folha. */
export function generateProducts(ctx: SeedContext, categories: readonly CategorySeed[], specialties: Map<number, number[]>): Product[] {
  const rng = ctx.rng('produtos');
  const leaves = categories.filter((c) => c.leaf);
  const rootOf = (category: Category): number => {
    let current = category;
    while (current.parentId !== null) current = categories[current.parentId - 1]!;
    return current.id;
  };
  const suppliersByRoot = new Map<number, number[]>();
  for (const [supplierId, roots] of specialties) for (const root of roots) suppliersByRoot.set(root, [...(suppliersByRoot.get(root) ?? []), supplierId]);
  const allSuppliers = [...specialties.keys()];
  const leafWeights = leaves.map((leaf) => [leaf, leaf.leaf!.weight ?? 2] as const);
  const names = new Set<string>();
  const products: WithTranslations<Product, 'name' | 'line'>[] = [];
  for (let id = 1; id <= PRODUCT_COUNT; id++) {
    const category = rng.weighted(leafWeights);
    const leaf = category.leaf!;
    let name: Text;
    let line: Text;
    let tries = 0;
    // a marca (nome próprio) é a mesma em todo idioma; em inglês ela vem antes ("Vitalis Puppy Food")
    do {
      const noun = rng.pick(leaf.nouns);
      const brand = rng.pick(BRANDS);
      line = compose((l) => (l === 'en' ? `${brand} ${noun.en}` : `${noun[l]} ${brand}`));
      const variant = rng.pick(leaf.variants);
      const size = rng.pick(leaf.sizes);
      const base = line;
      name = compose((l) => `${base[l]} ${variant[l]} ${size[l]}`);
    } while (names.has(name.pt) && ++tries < 50);
    if (names.has(name.pt)) {
      const repeated = name;
      name = compose((l) => `${repeated[l]} (${id})`);
    }
    names.add(name.pt);
    const [min, max] = leaf.price;
    const price = Math.round((min + (max - min) * rng.next() ** 1.7) / 100) * 100 - 10;
    const tags = [...leaf.tags.filter((t) => leaf.tags.length === 1 || rng.chance(0.7))];
    if (!tags.length) tags.push(leaf.tags[0]!);
    for (const [tag, p] of [['premium', 0.18], ['super-premium', 0.06], ['natural', 0.1], ['hipoalergenico', 0.05], ['grain-free', 0.04], ['sem-corantes', 0.08], ['promocao', 0.1], ['lancamento', 0.06], ['importado', 0.07], ['eco', 0.05]] as const) {
      if (rng.chance(p)) tags.push(tag);
    }
    const suppliers = suppliersByRoot.get(rootOf(category)) ?? allSuppliers;
    products.push({
      id,
      sku: `PC-${String(id).padStart(5, '0')}`,
      ean: randomEan(rng),
      ...columns('name', name),
      ...columns('line', line),
      categoryId: category.id,
      tags,
      price,
      cost: Math.round((price * (0.52 + rng.next() * 0.18)) / 10) * 10,
      supplierId: rng.pick(suppliers),
      active: rng.chance(0.96),
    });
  }
  return products;
}

/** Popularidade (0 a 1) de cada produto: poucos vendem muito. */
export function popularity(ctx: SeedContext, products: readonly Product[]): Float64Array {
  const rng = ctx.rng('popularidade');
  const values = new Float64Array(products.length + 1);
  for (const product of products) values[product.id] = product.active ? rng.next() ** 4 : 0;
  return values;
}

/** Gera o estoque de cada produto em cada unidade. */
export function generateStock(ctx: SeedContext, units: readonly Unit[], products: readonly Product[], categories: readonly CategorySeed[], pop: Float64Array): StockLevel[] {
  const rng = ctx.rng('estoque');
  const levels: StockLevel[] = [];
  for (const product of products) {
    const perishable = categories[product.categoryId - 1]!.leaf?.perishable ?? false;
    for (const unit of units) {
      const minimum = Math.max(2, Math.round(3 + pop[product.id]! * 25 + rng.int(0, 4)));
      const roll = rng.next();
      const quantity = roll < 0.03 ? 0 : roll < 0.11 ? rng.int(1, minimum - 1) : Math.round(minimum * (1.1 + rng.next() * 3.5));
      levels.push({
        productId: product.id,
        unitId: unit.id,
        quantity,
        minimum,
        batch: perishable ? `${String.fromCharCode(65 + rng.int(0, 25))}${rng.digits(5)}` : '',
        expires: perishable ? addDays(ctx.anchor, rng.chance(0.04) ? rng.int(-5, 20) : rng.int(21, 540)) : null,
      });
    }
  }
  return levels;
}

/** Gera os pedidos de compra e os movimentos de estoque (entradas dos pedidos recebidos e ajustes). */
export function generateOrders(ctx: SeedContext, units: readonly Unit[], users: readonly User[], suppliers: readonly Supplier[], products: readonly Product[]): { orders: PurchaseOrder[]; movements: StockMovement[] } {
  const rng = ctx.rng('pedidos');
  const bySupplier = new Map<number, Product[]>();
  for (const p of products) if (p.active) bySupplier.set(p.supplierId, [...(bySupplier.get(p.supplierId) ?? []), p]);
  const managers = (unitId: number) => users.filter((u) => u.profile === 'gerente' && u.unitIds.includes(unitId));
  const anchorDay = dayNumber(ctx.anchor);
  const orders: PurchaseOrder[] = [];
  const movements: StockMovement[] = [];
  const drafts: Omit<PurchaseOrder, 'id'>[] = [];
  for (const supplier of suppliers) {
    const catalog = bySupplier.get(supplier.id) ?? [];
    if (!catalog.length) continue;
    const count = rng.int(2, 5);
    for (let i = 0; i < count; i++) {
      const back = rng.int(0, 180);
      const status: PurchaseOrder['status'] = back <= 1 && rng.chance(0.5) ? 'rascunho' : back < supplier.leadDays ? 'enviado' : 'recebido';
      drafts.push({
        supplierId: supplier.id,
        unitId: rng.pick(units).id,
        status,
        items: rng.sample(catalog, rng.int(3, 10)).map((p) => ({ productId: p.id, quantity: rng.pick([6, 12, 12, 24, 24, 36, 48]), cost: p.cost })),
        createdAt: at(addDays(ctx.anchor, -back), rng.int(8 * 60, 17 * 60)),
      });
    }
  }
  drafts.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  for (const draft of drafts) {
    const order: PurchaseOrder = { id: orders.length + 1, ...draft };
    orders.push(order);
    if (order.status !== 'recebido') continue;
    const supplier = suppliers[order.supplierId - 1]!;
    const received = addDays(order.createdAt.slice(0, 10), supplier.leadDays);
    if (dayNumber(received) > anchorDay) continue;
    const who = managers(order.unitId)[0] ?? users[0]!;
    for (const item of order.items) {
      movements.push({ id: movements.length + 1, productId: item.productId, unitId: order.unitId, kind: 'entrada', quantity: item.quantity, at: at(received, rng.int(9 * 60, 16 * 60)), userId: who.id });
    }
  }
  // ajustes de inventário esparsos
  for (let i = 0; i < 300; i++) {
    const product = rng.pick(products);
    const unit = rng.pick(units);
    movements.push({ id: 0, productId: product.id, unitId: unit.id, kind: 'ajuste', quantity: rng.pick([-3, -2, -1, -1, 1, 2]), at: at(addDays(ctx.anchor, -rng.int(0, 180)), rng.int(8 * 60, 18 * 60)), userId: (managers(unit.id)[0] ?? users[0]!).id });
  }
  movements.sort((a, b) => a.at.localeCompare(b.at));
  movements.forEach((m, i) => (m.id = i + 1));
  return { orders, movements };
}
