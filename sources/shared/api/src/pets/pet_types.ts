/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Assunto `pets` (recursos `/pets` — vacinas, prontuário, fotos, genealogia — e a taxonomia `/especies`, `/racas`):
 * as entidades, as linhas da API, o que se grava e os erros comuns às ações do assunto.
 */
import { restError, RestErrors } from "../rest_error";

/** Porte do animal (também a chave da tabela de preços). */
export const SIZES = ["P", "M", "G", "GG"] as const;
/** Porte do animal. */
export type AnimalSize = (typeof SIZES)[number];

/** Espécie. */
export interface Species {
  id: string;
  name: string;
}

/** Raça. */
export interface Breed {
  id: number;
  speciesId: string;
  group: string;
  name: string;
}

/** Pet. */
export interface Pet {
  id: number;
  customerId: number;
  name: string;
  speciesId: string;
  breedId: number | null;
  size: AnimalSize;
  sex: "M" | "F";
  coat: string;
  birth: string | null;
  neutered: boolean;
  /** Pesagens, em gramas. */
  weights: { date: string; grams: number }[];
  photoIds: number[];
  mainPhotoId: number | null;
  fatherId: number | null;
  motherId: number | null;
  allergies: string;
}

/** Vacina aplicada. */
export interface Vaccine {
  id: number;
  petId: number;
  name: string;
  date: string;
  batch: string;
  next: string | null;
}

/** Anotação do prontuário. */
export interface MedicalNote {
  id: number;
  petId: number;
  date: string;
  vetId: number;
  /** HTML sanitizado na entrada. */
  html: string;
  attachmentIds: number[];
}

/** Linha de pet da API: o cadastro com os nomes do tutor, da espécie e da raça, e a foto. */
export type PetRow = Pet & {
  customerName: string;
  speciesName: string;
  breedName: string;
  photoUrl: string;
};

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
  sex: "M" | "F";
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
  sex: "M" | "F";
  birth: string | null;
  photoUrl: string;
}

/** A genealogia do pet: ele, os ascendentes e os filhos. */
export type Pedigree = PedigreeNode & { children: PedigreeChild[] };

/** Campos do cadastro do pet. */
export interface PetFields {
  customerId: number;
  name: string;
  speciesId: string;
  breedId: number | null;
  size: AnimalSize;
  sex: "M" | "F";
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

/**
 * Erros do assunto. Os específicos têm `reason`; os de validação de campo são o genérico `RestErrors.Validation` (a
 * mensagem diz qual campo).
 */
export const PetErrors = {
  /** O pet não existe. */
  NotFound: restError(
    404,
    "nao_encontrado",
    "pets.pet_not_found",
    "pet inexistente",
  ),
  /** O pet tem atendimentos e não pode ser excluído. */
  InUse: restError(409, "conflito", "pets.pet_in_use", "pet com atendimentos"),
  /** Só veterinário ou gerente escreve no prontuário. */
  RecordVetOnly: restError(
    403,
    "acesso",
    "pets.record_vet_only",
    "prontuário só para veterinário ou gerente",
  ),
  /** Campo inválido (tutor, espécie, raça, pais, datas, pesos, fotos, vacinas, anexos): genérico. */
  Invalid: RestErrors.Validation,
} as const;
