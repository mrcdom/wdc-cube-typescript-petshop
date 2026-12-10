/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Recursos `/pets` (vacinas, prontuário, fotos, genealogia), `/arquivos` e a taxonomia
 * (`/especies`, `/racas`).
 */
import type { AnimalSize, Breed, MedicalNote, Pet, Species } from './model';

/** Linha de pet da API: o cadastro com os nomes do tutor, da espécie e da raça, e a foto. */
export type PetRow = Pet & { customerName: string; speciesName: string; breedName: string; photoUrl: string };

/** Anotação do prontuário com o nome de quem escreveu. */
export type MedicalNoteRow = MedicalNote & { vetName: string };

/** Espécie com as contagens (`/especies`). */
export type SpeciesRow = Species & { breedCount: number; petCount: number };

/** Raça com a contagem de pets (`/racas`). */
export type BreedRow = Breed & { petCount: number };

/** Nó da genealogia (até 3 gerações acima). */
export interface PedigreeNode {
  id: number;
  name: string;
  sex: 'M' | 'F';
  breedName: string;
  birth: string | null;
  photoUrl: string;
  father: PedigreeNode | null;
  mother: PedigreeNode | null;
}

/** Filho na genealogia. */
export interface PedigreeChild {
  id: number;
  name: string;
  sex: 'M' | 'F';
  birth: string | null;
  photoUrl: string;
}

/** A genealogia do pet: ele, os ascendentes e os filhos. */
export type Pedigree = PedigreeNode & { children: PedigreeChild[] };

/** Arquivo enviado. */
export interface UploadedFile {
  id: number;
  name: string;
  type: string;
  size: number;
}

/** Campos do cadastro do pet. */
export interface PetFields {
  customerId: number;
  name: string;
  speciesId: string;
  breedId: number | null;
  size: AnimalSize;
  sex: 'M' | 'F';
  coat: string;
  birth: string | null;
  neutered: boolean;
  allergies: string;
  weights?: { date: string; grams: number }[];
  photoIds?: number[];
  mainPhotoId?: number | null;
  fatherId?: number | null;
  motherId?: number | null;
}

/** Vacina a salvar (sem id: nova). */
export interface VaccineFields {
  id?: number;
  name: string;
  date: string;
  batch: string;
  next: string | null;
}
