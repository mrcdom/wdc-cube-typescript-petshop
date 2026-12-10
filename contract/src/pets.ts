/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Recursos `/pets` (vacinas, prontuário, fotos, genealogia) e a taxonomia (`/especies`, `/racas`): movidos para
 * `petshop-api` (assunto `pets`). Reexportados aqui enquanto houver assunto não convertido.
 */
export type {
  BreedRow,
  MedicalNoteRow,
  Pedigree,
  PedigreeChild,
  PedigreeNode,
  PetFields,
  PetRow,
  SpeciesRow,
  UploadedFile,
  VaccineFields,
} from 'petshop-api';
