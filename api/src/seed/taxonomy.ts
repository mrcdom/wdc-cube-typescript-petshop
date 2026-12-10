/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Espécies e raças (taxonomia espécie → grupo → raça): 6 espécies, 126 raças.
 */
import type { AnimalSize, Breed, Species } from 'petshop-presentation/domain';

/** As espécies, com a participação nos pets gerados. */
export const SPECIES: readonly (Species & { share: number; coats: string[] })[] = [
  { id: 'cao', name: 'Cão', share: 60, coats: ['Caramelo', 'Preto', 'Branco', 'Tricolor', 'Tigrado', 'Marrom', 'Dourado', 'Cinza', 'Bege', 'Preto e branco'] },
  { id: 'gato', name: 'Gato', share: 28, coats: ['Rajado', 'Preto', 'Branco', 'Cinza', 'Laranja', 'Frajola', 'Escaminha', 'Siamês', 'Creme'] },
  { id: 'ave', name: 'Ave', share: 5, coats: ['Amarelo', 'Verde', 'Azul', 'Cinza', 'Branco', 'Arlequim'] },
  { id: 'roedor', name: 'Roedores e coelhos', share: 4, coats: ['Branco', 'Caramelo', 'Cinza', 'Preto', 'Malhado', 'Creme'] },
  { id: 'reptil', name: 'Réptil', share: 2, coats: ['Verde', 'Marrom', 'Laranja', 'Amarelo'] },
  { id: 'peixe', name: 'Peixe', share: 1, coats: ['Laranja', 'Azul', 'Vermelho', 'Prata', 'Dourado'] },
];

/** Cor de cada pelagem (para o SVG). */
export const COAT_COLORS: Record<string, string> = {
  Caramelo: '#c98b4a', Preto: '#2b2b2b', Branco: '#f4f1ea', Tricolor: '#8a5a33', Tigrado: '#7a5230', Marrom: '#6b4226',
  Dourado: '#d9a441', Cinza: '#8e9196', Bege: '#d8c3a0', 'Preto e branco': '#3a3a3a', Rajado: '#9a7a55', Laranja: '#e8892f',
  Frajola: '#262626', Escaminha: '#5a3b2a', Siamês: '#e9dcc4', Creme: '#efe0bf', Amarelo: '#f2cf3a', Verde: '#5aa64b',
  Azul: '#4f86c6', Arlequim: '#c2563a', Malhado: '#b08a64', Vermelho: '#cf3b33', Prata: '#c8ccd2',
};

type BreedDef = readonly [name: string, size: AnimalSize];
const B: Record<string, Record<string, readonly BreedDef[]>> = {
  cao: {
    Companhia: [['Shih Tzu', 'P'], ['Lhasa Apso', 'P'], ['Maltês', 'P'], ['Poodle Toy', 'P'], ['Yorkshire Terrier', 'P'], ['Pug', 'P'], ['Bichon Frisé', 'P'], ['Cavalier King Charles', 'P'], ['Chihuahua', 'P'], ['Pinscher Miniatura', 'P'], ['Spitz Alemão', 'P'], ['Papillon', 'P'], ['Pequinês', 'P'], ['Buldogue Francês', 'M']],
    Pastores: [['Pastor Alemão', 'G'], ['Border Collie', 'M'], ['Pastor Australiano', 'M'], ['Pastor Belga Malinois', 'G'], ['Collie', 'G'], ['Pastor de Shetland', 'P'], ['Welsh Corgi Pembroke', 'P'], ['Old English Sheepdog', 'G']],
    Terriers: [['Jack Russell Terrier', 'P'], ['Bull Terrier', 'M'], ['Fox Terrier', 'P'], ['Schnauzer Miniatura', 'P'], ['West Highland White Terrier', 'P'], ['Staffordshire Bull Terrier', 'M'], ['Airedale Terrier', 'G'], ['Scottish Terrier', 'P']],
    'Retrievers e farejadores': [['Labrador Retriever', 'G'], ['Golden Retriever', 'G'], ['Beagle', 'M'], ['Basset Hound', 'M'], ['Dachshund', 'P'], ['Cocker Spaniel Inglês', 'M'], ['Springer Spaniel', 'M'], ['Weimaraner', 'G'], ['Pointer Inglês', 'G'], ['Setter Irlandês', 'G']],
    Molossos: [['Rottweiler', 'GG'], ['Boxer', 'G'], ['Dogue Alemão', 'GG'], ['Mastiff', 'GG'], ['Bulldog Inglês', 'M'], ['Shar-pei', 'M'], ['Cane Corso', 'GG'], ['Fila Brasileiro', 'GG'], ['São Bernardo', 'GG'], ['Boiadeiro Bernês', 'GG'], ['Dobermann', 'G']],
    'Spitz e nórdicos': [['Husky Siberiano', 'G'], ['Akita', 'G'], ['Chow Chow', 'M'], ['Samoieda', 'G'], ['Malamute do Alasca', 'GG'], ['Shiba Inu', 'M']],
    'Sem raça definida': [['SRD pequeno', 'P'], ['SRD médio', 'M'], ['SRD grande', 'G']],
  },
  gato: {
    'Pelo longo': [['Persa', 'P'], ['Maine Coon', 'M'], ['Ragdoll', 'M'], ['Angorá Turco', 'P'], ['Himalaio', 'P'], ['Norueguês da Floresta', 'M'], ['Siberiano', 'M'], ['Sagrado da Birmânia', 'P']],
    'Pelo curto': [['Siamês', 'P'], ['British Shorthair', 'P'], ['American Shorthair', 'P'], ['Bengal', 'P'], ['Abissínio', 'P'], ['Azul Russo', 'P'], ['Exótico', 'P'], ['Scottish Fold', 'P'], ['Burmês', 'P'], ['Oriental', 'P'], ['Bombaim', 'P'], ['Savannah', 'M'], ['Mau Egípcio', 'P']],
    'Sem pelo e rex': [['Sphynx', 'P'], ['Devon Rex', 'P'], ['Cornish Rex', 'P']],
    'Sem raça definida': [['SRD', 'P']],
  },
  ave: {
    Psitacídeos: [['Calopsita', 'P'], ['Periquito Australiano', 'P'], ['Agapórnis', 'P'], ['Papagaio-verdadeiro', 'P'], ['Ring-neck', 'P'], ['Rosela', 'P'], ['Cacatua', 'M']],
    Passeriformes: [['Canário Belga', 'P'], ['Mandarim', 'P'], ['Manon', 'P'], ['Diamante-de-gould', 'P'], ['Coleiro', 'P']],
    Outras: [['Codorna', 'P'], ['Galinha Garnisé', 'P']],
  },
  roedor: {
    Roedores: [['Hamster Sírio', 'P'], ['Hamster Anão Russo', 'P'], ['Porquinho-da-índia', 'P'], ['Chinchila', 'P'], ['Gerbil', 'P'], ['Twister', 'P'], ['Topolino', 'P']],
    Lagomorfos: [['Coelho Mini Lop', 'P'], ['Coelho Lionhead', 'P'], ['Coelho Holandês', 'P'], ['Coelho Fuzzy Lop', 'P']],
    Mustelídeos: [['Furão', 'P']],
  },
  reptil: {
    Quelônios: [['Tigre-d’água', 'P'], ['Jabuti-piranga', 'M'], ['Tartaruga-de-orelha-vermelha', 'P']],
    Lagartos: [['Gecko-leopardo', 'P'], ['Dragão-barbudo', 'P'], ['Iguana-verde', 'M']],
    Serpentes: [['Corn snake', 'P'], ['Jiboia', 'M']],
  },
  peixe: {
    'Água doce': [['Betta', 'P'], ['Kinguio', 'P'], ['Guppy', 'P'], ['Acará-disco', 'P'], ['Neon', 'P']],
    'Água salgada': [['Peixe-palhaço', 'P'], ['Cirurgião-patela', 'P']],
  },
};

/** Raça com o porte típico. */
export type BreedSeed = Breed & { size: AnimalSize };

/** As raças (ids a partir de 1, na ordem da tabela). */
export const BREEDS: readonly BreedSeed[] = (() => {
  const list: BreedSeed[] = [];
  for (const species of SPECIES) {
    for (const [group, breeds] of Object.entries(B[species.id]!)) {
      for (const [name, size] of breeds) list.push({ id: list.length + 1, speciesId: species.id, group, name, size });
    }
  }
  return list;
})();
