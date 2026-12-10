/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Recurso `/pets` (vacinas, prontuário, fotos, genealogia) e a taxonomia que o cadastro do pet lê
 * (`/especies`, `/racas`). A área de pets é a dona do vocabulário; a ficha do pet (genérico), a ficha
 * do tutor e a agenda importam daqui.
 */
import type { AnimalSize, BreedRow, MedicalNoteRow, Page, Pedigree, PetFields, PetRow, SpeciesRow, UploadedFile, Vaccine, VaccineFields } from 'petshop-contract';
import { FileCreate } from 'petshop-api';
import { apiSession, HttpClient } from '../../../../infra/index';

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
} from 'petshop-contract';

/** Consulta da lista de pets. */
export interface PetQuery {
  search: string | undefined;
  species: string | undefined;
  size: AnimalSize | undefined;
  /** Página a partir de 1. */
  page: number;
  pageSize: number;
}

/** Acesso ao recurso `/pets`. */
export class PetsApi {
  /** A instância usada pelos presenters (os testes a espionam). */
  static readonly INSTANCE = new PetsApi();

  readonly #http = HttpClient.INSTANCE;

  /** Página de pets. */
  async list(query: PetQuery): Promise<Page<PetRow>> {
    const params = new URLSearchParams();
    if (query.search) params.set('q', query.search);
    if (query.species) params.set('especie', query.species);
    if (query.size) params.set('porte', query.size);
    params.set('page', String(Math.max(0, query.page - 1)));
    params.set('size', String(query.pageSize));
    params.set('sort', 'name:asc');
    return this.#http.request<Page<PetRow>>('GET', `/pets?${params.toString()}`);
  }

  /** Um pet. */
  async get(id: number): Promise<PetRow> {
    return this.#http.request<PetRow>('GET', `/pets/${id}`);
  }

  /** Cadastra. */
  async create(fields: PetFields): Promise<PetRow> {
    return this.#http.request<PetRow>('POST', '/pets', fields);
  }

  /** Altera (os campos ausentes ficam como estão). */
  async update(id: number, fields: Partial<PetFields>): Promise<PetRow> {
    return this.#http.request<PetRow>('PUT', `/pets/${id}`, fields);
  }

  /** Vacinas, mais recentes primeiro. */
  async vaccines(id: number): Promise<Vaccine[]> {
    return this.#http.request<Vaccine[]>('GET', `/pets/${id}/vacinas`);
  }

  /** Troca a lista de vacinas (as que faltam são excluídas). */
  async saveVaccines(id: number, list: VaccineFields[]): Promise<Vaccine[]> {
    return this.#http.request<Vaccine[]>('PUT', `/pets/${id}/vacinas`, list);
  }

  /** Prontuário, mais recentes primeiro. */
  async notes(id: number): Promise<MedicalNoteRow[]> {
    return this.#http.request<MedicalNoteRow[]>('GET', `/pets/${id}/prontuario`);
  }

  /** Escreve no prontuário (só veterinário ou gerente). */
  async addNote(id: number, html: string, attachmentIds: number[]): Promise<MedicalNoteRow> {
    return this.#http.request<MedicalNoteRow>('POST', `/pets/${id}/prontuario`, { html, attachmentIds });
  }

  /** Envia fotos (a primeira vira a principal se não houver). */
  async uploadPhoto(id: number, file: Blob, name: string): Promise<{ files: UploadedFile[]; pet: PetRow }> {
    const form = new FormData();
    form.append('file', file, name);
    return this.#http.upload(`/pets/${id}/fotos`, form);
  }

  /** Envia um anexo (exame em PDF ou imagem). */
  async uploadFile(file: Blob, name: string): Promise<UploadedFile> {
    const {
      files: [first],
    } = await new FileCreate().file(file, name).run(apiSession());
    if (!first) throw new Error('O servidor não devolveu o arquivo.');
    return first;
  }

  /** A genealogia. */
  async pedigree(id: number): Promise<Pedigree> {
    return this.#http.request<Pedigree>('GET', `/pets/${id}/genealogia`);
  }

  /** As espécies. */
  async species(): Promise<SpeciesRow[]> {
    return this.#http.request<SpeciesRow[]>('GET', '/especies');
  }

  /** As raças de uma espécie. */
  async breeds(speciesId: string): Promise<BreedRow[]> {
    return this.#http.request<BreedRow[]>('GET', `/racas?especie=${encodeURIComponent(speciesId)}`);
  }

  /** Endereço absoluto de uma imagem ou arquivo que a API dá relativo. */
  fileUrl(relative: string): string {
    return `${this.#http.baseUrl}/${relative}`;
  }
}
