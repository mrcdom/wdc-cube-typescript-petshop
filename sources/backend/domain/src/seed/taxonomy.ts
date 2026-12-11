/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Species and breeds (species → group → breed taxonomy): 6 species, 126 breeds.
 */
import type { AnimalSize, Breed, Species } from 'petshop-shared-api';
import { columns } from './text';
import { same, tx, type Text } from '../repo/translated_text';

/** The coats (key: the Portuguese name, as in the old seed). */
const COATS: Record<string, Text & { color: string }> = {
  Caramelo: { ...tx('Fawn', 'Caramelo', 'Fulvo'), color: '#c98b4a' },
  Preto: { ...tx('Black', 'Preto', 'Nero'), color: '#2b2b2b' },
  Branco: { ...tx('White', 'Branco', 'Bianco'), color: '#f4f1ea' },
  Tricolor: { ...tx('Tricolor', 'Tricolor', 'Tricolore'), color: '#8a5a33' },
  Tigrado: { ...tx('Brindle', 'Tigrado', 'Tigrato'), color: '#7a5230' },
  Marrom: { ...tx('Brown', 'Marrom', 'Marrone'), color: '#6b4226' },
  Dourado: { ...tx('Golden', 'Dourado', 'Dorato'), color: '#d9a441' },
  Cinza: { ...tx('Grey', 'Cinza', 'Grigio'), color: '#8e9196' },
  Bege: { ...tx('Beige', 'Bege', 'Beige'), color: '#d8c3a0' },
  'Preto e branco': { ...tx('Black and white', 'Preto e branco', 'Bianco e nero'), color: '#3a3a3a' },
  Rajado: { ...tx('Tabby', 'Rajado', 'Tigrato tabby'), color: '#9a7a55' },
  Laranja: { ...tx('Orange', 'Laranja', 'Arancione'), color: '#e8892f' },
  Frajola: { ...tx('Tuxedo', 'Frajola', 'Smoking'), color: '#262626' },
  Escaminha: { ...tx('Tortoiseshell', 'Escaminha', 'Tartarugato'), color: '#5a3b2a' },
  Siamês: { ...tx('Colorpoint', 'Siamês', 'Colorpoint'), color: '#e9dcc4' },
  Creme: { ...tx('Cream', 'Creme', 'Crema'), color: '#efe0bf' },
  Amarelo: { ...tx('Yellow', 'Amarelo', 'Giallo'), color: '#f2cf3a' },
  Verde: { ...tx('Green', 'Verde', 'Verde'), color: '#5aa64b' },
  Azul: { ...tx('Blue', 'Azul', 'Blu'), color: '#4f86c6' },
  Arlequim: { ...tx('Harlequin', 'Arlequim', 'Arlecchino'), color: '#c2563a' },
  Malhado: { ...tx('Spotted', 'Malhado', 'Pezzato'), color: '#b08a64' },
  Vermelho: { ...tx('Red', 'Vermelho', 'Rosso'), color: '#cf3b33' },
  Prata: { ...tx('Silver', 'Prata', 'Argento'), color: '#c8ccd2' },
};
const coats = (...names: string[]): Text[] => names.map((n) => COATS[n]!);

/** The species, with their share of the generated pets and their coats. */
export const SPECIES: readonly (Pick<Species, 'id'> & { name: Text; share: number; coats: Text[] })[] = [
  {
    id: 'dog',
    name: tx('Dog', 'Cão', 'Cane'),
    share: 60,
    coats: coats('Caramelo', 'Preto', 'Branco', 'Tricolor', 'Tigrado', 'Marrom', 'Dourado', 'Cinza', 'Bege', 'Preto e branco'),
  },
  {
    id: 'cat',
    name: tx('Cat', 'Gato', 'Gatto'),
    share: 28,
    coats: coats('Rajado', 'Preto', 'Branco', 'Cinza', 'Laranja', 'Frajola', 'Escaminha', 'Siamês', 'Creme'),
  },
  { id: 'bird', name: tx('Bird', 'Ave', 'Uccello'), share: 5, coats: coats('Amarelo', 'Verde', 'Azul', 'Cinza', 'Branco', 'Arlequim') },
  {
    id: 'rodent',
    name: tx('Rodents and rabbits', 'Roedores e coelhos', 'Roditori e conigli'),
    share: 4,
    coats: coats('Branco', 'Caramelo', 'Cinza', 'Preto', 'Malhado', 'Creme'),
  },
  { id: 'reptile', name: tx('Reptile', 'Réptil', 'Rettile'), share: 2, coats: coats('Verde', 'Marrom', 'Laranja', 'Amarelo') },
  { id: 'fish', name: tx('Fish', 'Peixe', 'Pesce'), share: 1, coats: coats('Laranja', 'Azul', 'Vermelho', 'Prata', 'Dourado') },
];

/** The species as records (`name`, `name_pt`, `name_it`). */
export const SPECIES_RECORDS = (): Species[] => SPECIES.map(({ id, name }) => ({ id, ...columns('name', name) }) as Species);

/** Color of each coat (for the SVG), by its name in any language. */
export const COAT_COLORS: Record<string, string> = Object.fromEntries(
  Object.values(COATS).flatMap((c) => [
    [c.en, c.color],
    [c.pt, c.color],
    [c.it, c.color],
  ]),
);

type BreedDef = readonly [name: Text, size: AnimalSize];
type GroupDef = readonly [group: Text, breeds: readonly BreedDef[]];
/** Breed whose name is the same in the three languages. */
const b = (name: string, size: AnimalSize): BreedDef => [same(name), size];
/** Breed with a name in each language. */
const t = (en: string, pt: string, it: string, size: AnimalSize): BreedDef => [tx(en, pt, it), size];

/** The "mixed breed" group (compared by the generation). */
export const SRD_GROUP = tx('Mixed breed', 'Sem raça definida', 'Meticcio');

const B: Record<string, readonly GroupDef[]> = {
  dog: [
    [
      tx('Companion', 'Companhia', 'Compagnia'),
      [
        b('Shih Tzu', 'S'),
        b('Lhasa Apso', 'S'),
        t('Maltese', 'Maltês', 'Maltese', 'S'),
        t('Toy Poodle', 'Poodle Toy', 'Barboncino toy', 'S'),
        b('Yorkshire Terrier', 'S'),
        b('Pug', 'S'),
        t('Bichon Frise', 'Bichon Frisé', 'Bichon à poil frisé', 'S'),
        t('Cavalier King Charles Spaniel', 'Cavalier King Charles', 'Cavalier King Charles Spaniel', 'S'),
        b('Chihuahua', 'S'),
        t('Miniature Pinscher', 'Pinscher Miniatura', 'Pinscher nano', 'S'),
        t('German Spitz', 'Spitz Alemão', 'Volpino tedesco', 'S'),
        b('Papillon', 'S'),
        t('Pekingese', 'Pequinês', 'Pechinese', 'S'),
        t('French Bulldog', 'Buldogue Francês', 'Bulldog francese', 'M'),
      ],
    ],
    [
      tx('Herding dogs', 'Pastores', 'Cani da pastore'),
      [
        t('German Shepherd', 'Pastor Alemão', 'Pastore tedesco', 'L'),
        b('Border Collie', 'M'),
        t('Australian Shepherd', 'Pastor Australiano', 'Pastore australiano', 'M'),
        t('Belgian Malinois', 'Pastor Belga Malinois', 'Pastore belga Malinois', 'L'),
        b('Collie', 'L'),
        t('Shetland Sheepdog', 'Pastor de Shetland', 'Pastore delle Shetland', 'S'),
        b('Welsh Corgi Pembroke', 'S'),
        t('Old English Sheepdog', 'Old English Sheepdog', 'Bobtail', 'L'),
      ],
    ],
    [
      tx('Terriers', 'Terriers', 'Terrier'),
      [
        b('Jack Russell Terrier', 'S'),
        b('Bull Terrier', 'M'),
        b('Fox Terrier', 'S'),
        t('Miniature Schnauzer', 'Schnauzer Miniatura', 'Schnauzer nano', 'S'),
        b('West Highland White Terrier', 'S'),
        b('Staffordshire Bull Terrier', 'M'),
        b('Airedale Terrier', 'L'),
        b('Scottish Terrier', 'S'),
      ],
    ],
    [
      tx('Retrievers and scent hounds', 'Retrievers e farejadores', 'Retriever e segugi'),
      [
        b('Labrador Retriever', 'L'),
        b('Golden Retriever', 'L'),
        b('Beagle', 'M'),
        b('Basset Hound', 'M'),
        t('Dachshund', 'Dachshund', 'Bassotto', 'S'),
        t('English Cocker Spaniel', 'Cocker Spaniel Inglês', 'Cocker spaniel inglese', 'M'),
        t('Springer Spaniel', 'Springer Spaniel', 'Springer spaniel', 'M'),
        t('Weimaraner', 'Weimaraner', 'Bracco di Weimar', 'L'),
        t('English Pointer', 'Pointer Inglês', 'Pointer inglese', 'L'),
        t('Irish Setter', 'Setter Irlandês', 'Setter irlandese', 'L'),
      ],
    ],
    [
      tx('Molossers', 'Molossos', 'Molossoidi'),
      [
        b('Rottweiler', 'XL'),
        b('Boxer', 'L'),
        t('Great Dane', 'Dogue Alemão', 'Alano', 'XL'),
        t('Mastiff', 'Mastiff', 'Mastiff', 'XL'),
        t('English Bulldog', 'Bulldog Inglês', 'Bulldog inglese', 'M'),
        t('Shar Pei', 'Shar-pei', 'Shar Pei', 'M'),
        b('Cane Corso', 'XL'),
        t('Fila Brasileiro', 'Fila Brasileiro', 'Fila brasileiro', 'XL'),
        t('Saint Bernard', 'São Bernardo', 'San Bernardo', 'XL'),
        t('Bernese Mountain Dog', 'Boiadeiro Bernês', 'Bovaro del Bernese', 'XL'),
        t('Dobermann', 'Dobermann', 'Dobermann', 'L'),
      ],
    ],
    [
      tx('Spitz and Nordic dogs', 'Spitz e nórdicos', 'Spitz e nordici'),
      [
        t('Siberian Husky', 'Husky Siberiano', 'Siberian Husky', 'L'),
        b('Akita', 'L'),
        b('Chow Chow', 'M'),
        t('Samoyed', 'Samoieda', 'Samoiedo', 'L'),
        t('Alaskan Malamute', 'Malamute do Alasca', 'Alaskan Malamute', 'XL'),
        b('Shiba Inu', 'M'),
      ],
    ],
    [
      SRD_GROUP,
      [
        t('Mixed breed small', 'SRD pequeno', 'Meticcio piccolo', 'S'),
        t('Mixed breed medium', 'SRD médio', 'Meticcio medio', 'M'),
        t('Mixed breed large', 'SRD grande', 'Meticcio grande', 'L'),
      ],
    ],
  ],
  cat: [
    [
      tx('Longhair', 'Pelo longo', 'Pelo lungo'),
      [
        t('Persian', 'Persa', 'Persiano', 'S'),
        b('Maine Coon', 'M'),
        b('Ragdoll', 'M'),
        t('Turkish Angora', 'Angorá Turco', 'Angora turco', 'S'),
        t('Himalayan', 'Himalaio', 'Himalayano', 'S'),
        t('Norwegian Forest Cat', 'Norueguês da Floresta', 'Norvegese delle foreste', 'M'),
        t('Siberian', 'Siberiano', 'Siberiano', 'M'),
        t('Birman', 'Sagrado da Birmânia', 'Sacro di Birmania', 'S'),
      ],
    ],
    [
      tx('Shorthair', 'Pelo curto', 'Pelo corto'),
      [
        t('Siamese', 'Siamês', 'Siamese', 'S'),
        b('British Shorthair', 'S'),
        b('American Shorthair', 'S'),
        b('Bengal', 'S'),
        t('Abyssinian', 'Abissínio', 'Abissino', 'S'),
        t('Russian Blue', 'Azul Russo', 'Blu di Russia', 'S'),
        t('Exotic Shorthair', 'Exótico', 'Esotico', 'S'),
        b('Scottish Fold', 'S'),
        t('Burmese', 'Burmês', 'Burmese', 'S'),
        t('Oriental Shorthair', 'Oriental', 'Orientale', 'S'),
        t('Bombay', 'Bombaim', 'Bombay', 'S'),
        b('Savannah', 'M'),
        t('Egyptian Mau', 'Mau Egípcio', 'Egyptian Mau', 'S'),
      ],
    ],
    [tx('Hairless and rex', 'Sem pelo e rex', 'Senza pelo e rex'), [b('Sphynx', 'S'), b('Devon Rex', 'S'), b('Cornish Rex', 'S')]],
    [SRD_GROUP, [t('Mixed breed', 'SRD', 'Meticcio', 'S')]],
  ],
  bird: [
    [
      tx('Parrots', 'Psitacídeos', 'Pappagalli'),
      [
        t('Cockatiel', 'Calopsita', 'Calopsitta', 'S'),
        t('Budgerigar', 'Periquito Australiano', 'Pappagallino ondulato', 'S'),
        t('Lovebird', 'Agapórnis', 'Inseparabile', 'S'),
        t('Blue-fronted Amazon', 'Papagaio-verdadeiro', 'Amazzone fronteblu', 'S'),
        t('Ring-necked Parakeet', 'Ring-neck', 'Parrocchetto dal collare', 'S'),
        t('Rosella', 'Rosela', 'Rosella', 'S'),
        t('Cockatoo', 'Cacatua', 'Cacatua', 'M'),
      ],
    ],
    [
      tx('Songbirds', 'Passeriformes', 'Passeriformi'),
      [
        t('Belgian Canary', 'Canário Belga', 'Canarino belga', 'S'),
        t('Zebra Finch', 'Mandarim', 'Diamante mandarino', 'S'),
        t('Society Finch', 'Manon', 'Passero del Giappone', 'S'),
        t('Gouldian Finch', 'Diamante-de-gould', 'Diamante di Gould', 'S'),
        t('Double-collared Seedeater', 'Coleiro', 'Beccasemi dal collare', 'S'),
      ],
    ],
    [tx('Others', 'Outras', 'Altri'), [t('Quail', 'Codorna', 'Quaglia', 'S'), t('Bantam Chicken', 'Galinha Garnisé', 'Gallina nana', 'S')]],
  ],
  rodent: [
    [
      tx('Rodents', 'Roedores', 'Roditori'),
      [
        t('Syrian Hamster', 'Hamster Sírio', 'Criceto dorato', 'S'),
        t('Russian Dwarf Hamster', 'Hamster Anão Russo', 'Criceto nano russo', 'S'),
        t('Guinea Pig', 'Porquinho-da-índia', 'Porcellino d’India', 'S'),
        t('Chinchilla', 'Chinchila', 'Cincillà', 'S'),
        b('Gerbil', 'S'),
        t('Fancy Rat', 'Twister', 'Ratto domestico', 'S'),
        t('Fancy Mouse', 'Topolino', 'Topolino', 'S'),
      ],
    ],
    [
      tx('Lagomorphs', 'Lagomorfos', 'Lagomorfi'),
      [
        t('Mini Lop Rabbit', 'Coelho Mini Lop', 'Coniglio Mini Lop', 'S'),
        t('Lionhead Rabbit', 'Coelho Lionhead', 'Coniglio testa di leone', 'S'),
        t('Dutch Rabbit', 'Coelho Holandês', 'Coniglio olandese', 'S'),
        t('Fuzzy Lop Rabbit', 'Coelho Fuzzy Lop', 'Coniglio Fuzzy Lop', 'S'),
      ],
    ],
    [tx('Mustelids', 'Mustelídeos', 'Mustelidi'), [t('Ferret', 'Furão', 'Furetto', 'S')]],
  ],
  reptile: [
    [
      tx('Turtles and tortoises', 'Quelônios', 'Cheloni'),
      [
        t('Brazilian Slider', 'Tigre-d’água', 'Testuggine palustre brasiliana', 'S'),
        t('Red-footed Tortoise', 'Jabuti-piranga', 'Testuggine dai piedi rossi', 'M'),
        t('Red-eared Slider', 'Tartaruga-de-orelha-vermelha', 'Testuggine dalle orecchie rosse', 'S'),
      ],
    ],
    [
      tx('Lizards', 'Lagartos', 'Sauri'),
      [
        t('Leopard Gecko', 'Gecko-leopardo', 'Geco leopardino', 'S'),
        t('Bearded Dragon', 'Dragão-barbudo', 'Drago barbuto', 'S'),
        t('Green Iguana', 'Iguana-verde', 'Iguana verde', 'M'),
      ],
    ],
    [tx('Snakes', 'Serpentes', 'Serpenti'), [t('Corn Snake', 'Corn snake', 'Serpente del grano', 'S'), t('Boa Constrictor', 'Jiboia', 'Boa constrictor', 'M')]],
  ],
  fish: [
    [
      tx('Freshwater', 'Água doce', 'Acqua dolce'),
      [
        t('Betta', 'Betta', 'Betta', 'S'),
        t('Goldfish', 'Kinguio', 'Pesce rosso', 'S'),
        b('Guppy', 'S'),
        t('Discus', 'Acará-disco', 'Discus', 'S'),
        t('Neon Tetra', 'Neon', 'Neon', 'S'),
      ],
    ],
    [
      tx('Saltwater', 'Água salgada', 'Acqua salata'),
      [t('Clownfish', 'Peixe-palhaço', 'Pesce pagliaccio', 'S'), t('Blue Tang', 'Cirurgião-patela', 'Pesce chirurgo blu', 'S')],
    ],
  ],
};

/** Breed with its typical size; name and group in the three languages. */
export type BreedSeed = Omit<Breed, 'name' | 'group'> & { group: Text; name: Text; size: AnimalSize };

/** The breeds (ids starting at 1, in table order). */
export const BREEDS: readonly BreedSeed[] = (() => {
  const list: BreedSeed[] = [];
  for (const species of SPECIES) {
    for (const [group, breeds] of B[species.id]!) {
      for (const [name, size] of breeds) list.push({ id: list.length + 1, speciesId: species.id, group, name, size });
    }
  }
  return list;
})();

/** The breeds as records (columns per language, in seed order). */
export const BREED_RECORDS = (): Breed[] =>
  BREEDS.map(({ id, speciesId, group, name, size }) => ({ id, speciesId, ...columns('group', group), ...columns('name', name), size }) as unknown as Breed);

/** The Portuguese name of a breed group given in any language (the pet drawing compares in Portuguese). */
const GROUP_PT = new Map<string, string>(
  Object.values(B).flatMap((groups) =>
    groups.flatMap(
      ([g]) =>
        [
          [g.en, g.pt],
          [g.pt, g.pt],
          [g.it, g.pt],
        ] as const,
    ),
  ),
);
export const groupInPortuguese = (group: string): string => GROUP_PT.get(group) ?? group;
