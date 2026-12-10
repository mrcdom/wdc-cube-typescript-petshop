/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Espécies e raças (taxonomia espécie → grupo → raça): 6 espécies, 126 raças.
 */
import type { AnimalSize, Breed, Species } from 'petshop-shared-api';
import { columns, same, tx, type Text } from './text';

/** As pelagens (chave: nome em português, como na semente antiga). */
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

/** As espécies, com a participação nos pets gerados e as pelagens. */
export const SPECIES: readonly (Pick<Species, 'id'> & { name: Text; share: number; coats: Text[] })[] = [
  {
    id: 'cao',
    name: tx('Dog', 'Cão', 'Cane'),
    share: 60,
    coats: coats('Caramelo', 'Preto', 'Branco', 'Tricolor', 'Tigrado', 'Marrom', 'Dourado', 'Cinza', 'Bege', 'Preto e branco'),
  },
  {
    id: 'gato',
    name: tx('Cat', 'Gato', 'Gatto'),
    share: 28,
    coats: coats('Rajado', 'Preto', 'Branco', 'Cinza', 'Laranja', 'Frajola', 'Escaminha', 'Siamês', 'Creme'),
  },
  { id: 'ave', name: tx('Bird', 'Ave', 'Uccello'), share: 5, coats: coats('Amarelo', 'Verde', 'Azul', 'Cinza', 'Branco', 'Arlequim') },
  {
    id: 'roedor',
    name: tx('Rodents and rabbits', 'Roedores e coelhos', 'Roditori e conigli'),
    share: 4,
    coats: coats('Branco', 'Caramelo', 'Cinza', 'Preto', 'Malhado', 'Creme'),
  },
  { id: 'reptil', name: tx('Reptile', 'Réptil', 'Rettile'), share: 2, coats: coats('Verde', 'Marrom', 'Laranja', 'Amarelo') },
  { id: 'peixe', name: tx('Fish', 'Peixe', 'Pesce'), share: 1, coats: coats('Laranja', 'Azul', 'Vermelho', 'Prata', 'Dourado') },
];

/** As espécies como registros (`name`, `name_pt`, `name_it`). */
export const SPECIES_RECORDS = (): Species[] => SPECIES.map(({ id, name }) => ({ id, ...columns('name', name) }) as Species);

/** Cor de cada pelagem (para o SVG), pelo nome em qualquer idioma. */
export const COAT_COLORS: Record<string, string> = Object.fromEntries(
  Object.values(COATS).flatMap((c) => [
    [c.en, c.color],
    [c.pt, c.color],
    [c.it, c.color],
  ]),
);

type BreedDef = readonly [name: Text, size: AnimalSize];
type GroupDef = readonly [group: Text, breeds: readonly BreedDef[]];
/** Raça cujo nome é o mesmo nos três idiomas. */
const b = (name: string, size: AnimalSize): BreedDef => [same(name), size];
/** Raça com nome em cada idioma. */
const t = (en: string, pt: string, it: string, size: AnimalSize): BreedDef => [tx(en, pt, it), size];

/** O grupo "sem raça definida" (comparado pela geração). */
export const SRD_GROUP = tx('Mixed breed', 'Sem raça definida', 'Meticcio');

const B: Record<string, readonly GroupDef[]> = {
  cao: [
    [
      tx('Companion', 'Companhia', 'Compagnia'),
      [
        b('Shih Tzu', 'P'),
        b('Lhasa Apso', 'P'),
        t('Maltese', 'Maltês', 'Maltese', 'P'),
        t('Toy Poodle', 'Poodle Toy', 'Barboncino toy', 'P'),
        b('Yorkshire Terrier', 'P'),
        b('Pug', 'P'),
        t('Bichon Frise', 'Bichon Frisé', 'Bichon à poil frisé', 'P'),
        t('Cavalier King Charles Spaniel', 'Cavalier King Charles', 'Cavalier King Charles Spaniel', 'P'),
        b('Chihuahua', 'P'),
        t('Miniature Pinscher', 'Pinscher Miniatura', 'Pinscher nano', 'P'),
        t('German Spitz', 'Spitz Alemão', 'Volpino tedesco', 'P'),
        b('Papillon', 'P'),
        t('Pekingese', 'Pequinês', 'Pechinese', 'P'),
        t('French Bulldog', 'Buldogue Francês', 'Bulldog francese', 'M'),
      ],
    ],
    [
      tx('Herding dogs', 'Pastores', 'Cani da pastore'),
      [
        t('German Shepherd', 'Pastor Alemão', 'Pastore tedesco', 'G'),
        b('Border Collie', 'M'),
        t('Australian Shepherd', 'Pastor Australiano', 'Pastore australiano', 'M'),
        t('Belgian Malinois', 'Pastor Belga Malinois', 'Pastore belga Malinois', 'G'),
        b('Collie', 'G'),
        t('Shetland Sheepdog', 'Pastor de Shetland', 'Pastore delle Shetland', 'P'),
        b('Welsh Corgi Pembroke', 'P'),
        t('Old English Sheepdog', 'Old English Sheepdog', 'Bobtail', 'G'),
      ],
    ],
    [
      tx('Terriers', 'Terriers', 'Terrier'),
      [
        b('Jack Russell Terrier', 'P'),
        b('Bull Terrier', 'M'),
        b('Fox Terrier', 'P'),
        t('Miniature Schnauzer', 'Schnauzer Miniatura', 'Schnauzer nano', 'P'),
        b('West Highland White Terrier', 'P'),
        b('Staffordshire Bull Terrier', 'M'),
        b('Airedale Terrier', 'G'),
        b('Scottish Terrier', 'P'),
      ],
    ],
    [
      tx('Retrievers and scent hounds', 'Retrievers e farejadores', 'Retriever e segugi'),
      [
        b('Labrador Retriever', 'G'),
        b('Golden Retriever', 'G'),
        b('Beagle', 'M'),
        b('Basset Hound', 'M'),
        t('Dachshund', 'Dachshund', 'Bassotto', 'P'),
        t('English Cocker Spaniel', 'Cocker Spaniel Inglês', 'Cocker spaniel inglese', 'M'),
        t('Springer Spaniel', 'Springer Spaniel', 'Springer spaniel', 'M'),
        t('Weimaraner', 'Weimaraner', 'Bracco di Weimar', 'G'),
        t('English Pointer', 'Pointer Inglês', 'Pointer inglese', 'G'),
        t('Irish Setter', 'Setter Irlandês', 'Setter irlandese', 'G'),
      ],
    ],
    [
      tx('Molossers', 'Molossos', 'Molossoidi'),
      [
        b('Rottweiler', 'GG'),
        b('Boxer', 'G'),
        t('Great Dane', 'Dogue Alemão', 'Alano', 'GG'),
        t('Mastiff', 'Mastiff', 'Mastiff', 'GG'),
        t('English Bulldog', 'Bulldog Inglês', 'Bulldog inglese', 'M'),
        t('Shar Pei', 'Shar-pei', 'Shar Pei', 'M'),
        b('Cane Corso', 'GG'),
        t('Fila Brasileiro', 'Fila Brasileiro', 'Fila brasileiro', 'GG'),
        t('Saint Bernard', 'São Bernardo', 'San Bernardo', 'GG'),
        t('Bernese Mountain Dog', 'Boiadeiro Bernês', 'Bovaro del Bernese', 'GG'),
        t('Dobermann', 'Dobermann', 'Dobermann', 'G'),
      ],
    ],
    [
      tx('Spitz and Nordic dogs', 'Spitz e nórdicos', 'Spitz e nordici'),
      [
        t('Siberian Husky', 'Husky Siberiano', 'Siberian Husky', 'G'),
        b('Akita', 'G'),
        b('Chow Chow', 'M'),
        t('Samoyed', 'Samoieda', 'Samoiedo', 'G'),
        t('Alaskan Malamute', 'Malamute do Alasca', 'Alaskan Malamute', 'GG'),
        b('Shiba Inu', 'M'),
      ],
    ],
    [
      SRD_GROUP,
      [
        t('Mixed breed small', 'SRD pequeno', 'Meticcio piccolo', 'P'),
        t('Mixed breed medium', 'SRD médio', 'Meticcio medio', 'M'),
        t('Mixed breed large', 'SRD grande', 'Meticcio grande', 'G'),
      ],
    ],
  ],
  gato: [
    [
      tx('Longhair', 'Pelo longo', 'Pelo lungo'),
      [
        t('Persian', 'Persa', 'Persiano', 'P'),
        b('Maine Coon', 'M'),
        b('Ragdoll', 'M'),
        t('Turkish Angora', 'Angorá Turco', 'Angora turco', 'P'),
        t('Himalayan', 'Himalaio', 'Himalayano', 'P'),
        t('Norwegian Forest Cat', 'Norueguês da Floresta', 'Norvegese delle foreste', 'M'),
        t('Siberian', 'Siberiano', 'Siberiano', 'M'),
        t('Birman', 'Sagrado da Birmânia', 'Sacro di Birmania', 'P'),
      ],
    ],
    [
      tx('Shorthair', 'Pelo curto', 'Pelo corto'),
      [
        t('Siamese', 'Siamês', 'Siamese', 'P'),
        b('British Shorthair', 'P'),
        b('American Shorthair', 'P'),
        b('Bengal', 'P'),
        t('Abyssinian', 'Abissínio', 'Abissino', 'P'),
        t('Russian Blue', 'Azul Russo', 'Blu di Russia', 'P'),
        t('Exotic Shorthair', 'Exótico', 'Esotico', 'P'),
        b('Scottish Fold', 'P'),
        t('Burmese', 'Burmês', 'Burmese', 'P'),
        t('Oriental Shorthair', 'Oriental', 'Orientale', 'P'),
        t('Bombay', 'Bombaim', 'Bombay', 'P'),
        b('Savannah', 'M'),
        t('Egyptian Mau', 'Mau Egípcio', 'Egyptian Mau', 'P'),
      ],
    ],
    [tx('Hairless and rex', 'Sem pelo e rex', 'Senza pelo e rex'), [b('Sphynx', 'P'), b('Devon Rex', 'P'), b('Cornish Rex', 'P')]],
    [SRD_GROUP, [t('Mixed breed', 'SRD', 'Meticcio', 'P')]],
  ],
  ave: [
    [
      tx('Parrots', 'Psitacídeos', 'Pappagalli'),
      [
        t('Cockatiel', 'Calopsita', 'Calopsitta', 'P'),
        t('Budgerigar', 'Periquito Australiano', 'Pappagallino ondulato', 'P'),
        t('Lovebird', 'Agapórnis', 'Inseparabile', 'P'),
        t('Blue-fronted Amazon', 'Papagaio-verdadeiro', 'Amazzone fronteblu', 'P'),
        t('Ring-necked Parakeet', 'Ring-neck', 'Parrocchetto dal collare', 'P'),
        t('Rosella', 'Rosela', 'Rosella', 'P'),
        t('Cockatoo', 'Cacatua', 'Cacatua', 'M'),
      ],
    ],
    [
      tx('Songbirds', 'Passeriformes', 'Passeriformi'),
      [
        t('Belgian Canary', 'Canário Belga', 'Canarino belga', 'P'),
        t('Zebra Finch', 'Mandarim', 'Diamante mandarino', 'P'),
        t('Society Finch', 'Manon', 'Passero del Giappone', 'P'),
        t('Gouldian Finch', 'Diamante-de-gould', 'Diamante di Gould', 'P'),
        t('Double-collared Seedeater', 'Coleiro', 'Beccasemi dal collare', 'P'),
      ],
    ],
    [tx('Others', 'Outras', 'Altri'), [t('Quail', 'Codorna', 'Quaglia', 'P'), t('Bantam Chicken', 'Galinha Garnisé', 'Gallina nana', 'P')]],
  ],
  roedor: [
    [
      tx('Rodents', 'Roedores', 'Roditori'),
      [
        t('Syrian Hamster', 'Hamster Sírio', 'Criceto dorato', 'P'),
        t('Russian Dwarf Hamster', 'Hamster Anão Russo', 'Criceto nano russo', 'P'),
        t('Guinea Pig', 'Porquinho-da-índia', 'Porcellino d’India', 'P'),
        t('Chinchilla', 'Chinchila', 'Cincillà', 'P'),
        b('Gerbil', 'P'),
        t('Fancy Rat', 'Twister', 'Ratto domestico', 'P'),
        t('Fancy Mouse', 'Topolino', 'Topolino', 'P'),
      ],
    ],
    [
      tx('Lagomorphs', 'Lagomorfos', 'Lagomorfi'),
      [
        t('Mini Lop Rabbit', 'Coelho Mini Lop', 'Coniglio Mini Lop', 'P'),
        t('Lionhead Rabbit', 'Coelho Lionhead', 'Coniglio testa di leone', 'P'),
        t('Dutch Rabbit', 'Coelho Holandês', 'Coniglio olandese', 'P'),
        t('Fuzzy Lop Rabbit', 'Coelho Fuzzy Lop', 'Coniglio Fuzzy Lop', 'P'),
      ],
    ],
    [tx('Mustelids', 'Mustelídeos', 'Mustelidi'), [t('Ferret', 'Furão', 'Furetto', 'P')]],
  ],
  reptil: [
    [
      tx('Turtles and tortoises', 'Quelônios', 'Cheloni'),
      [
        t('Brazilian Slider', 'Tigre-d’água', 'Testuggine palustre brasiliana', 'P'),
        t('Red-footed Tortoise', 'Jabuti-piranga', 'Testuggine dai piedi rossi', 'M'),
        t('Red-eared Slider', 'Tartaruga-de-orelha-vermelha', 'Testuggine dalle orecchie rosse', 'P'),
      ],
    ],
    [
      tx('Lizards', 'Lagartos', 'Sauri'),
      [
        t('Leopard Gecko', 'Gecko-leopardo', 'Geco leopardino', 'P'),
        t('Bearded Dragon', 'Dragão-barbudo', 'Drago barbuto', 'P'),
        t('Green Iguana', 'Iguana-verde', 'Iguana verde', 'M'),
      ],
    ],
    [tx('Snakes', 'Serpentes', 'Serpenti'), [t('Corn Snake', 'Corn snake', 'Serpente del grano', 'P'), t('Boa Constrictor', 'Jiboia', 'Boa constrictor', 'M')]],
  ],
  peixe: [
    [
      tx('Freshwater', 'Água doce', 'Acqua dolce'),
      [
        t('Betta', 'Betta', 'Betta', 'P'),
        t('Goldfish', 'Kinguio', 'Pesce rosso', 'P'),
        b('Guppy', 'P'),
        t('Discus', 'Acará-disco', 'Discus', 'P'),
        t('Neon Tetra', 'Neon', 'Neon', 'P'),
      ],
    ],
    [
      tx('Saltwater', 'Água salgada', 'Acqua salata'),
      [t('Clownfish', 'Peixe-palhaço', 'Pesce pagliaccio', 'P'), t('Blue Tang', 'Cirurgião-patela', 'Pesce chirurgo blu', 'P')],
    ],
  ],
};

/** Raça com o porte típico; nome e grupo nos três idiomas. */
export type BreedSeed = Omit<Breed, 'name' | 'group'> & { group: Text; name: Text; size: AnimalSize };

/** As raças (ids a partir de 1, na ordem da tabela). */
export const BREEDS: readonly BreedSeed[] = (() => {
  const list: BreedSeed[] = [];
  for (const species of SPECIES) {
    for (const [group, breeds] of B[species.id]!) {
      for (const [name, size] of breeds) list.push({ id: list.length + 1, speciesId: species.id, group, name, size });
    }
  }
  return list;
})();

/** As raças como registros (colunas por idioma, na ordem da semente). */
export const BREED_RECORDS = (): Breed[] =>
  BREEDS.map(({ id, speciesId, group, name, size }) => ({ id, speciesId, ...columns('group', group), ...columns('name', name), size }) as unknown as Breed);

/** O nome em português de um grupo de raça dado em qualquer idioma (o desenho do pet compara em português). */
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
