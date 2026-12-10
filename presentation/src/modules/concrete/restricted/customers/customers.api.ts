/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Recurso `/tutores` (e o CEP, que o cadastro do tutor lê): a área de tutores é a dona do
 * vocabulário; a agenda, o PDV e a ficha do pet importam daqui ("o atendimento usa o tutor").
 */
import type { Customer, Page, PageSize, SortTerm } from '../../../../domain/index';
import { HttpClient } from '../../../../infra/index';
import type { PetRow } from '../pets/pets.api';

/** Situação do tutor, como a API a calcula (ativo nos últimos meses, inativo, devedor). */
export type CustomerSituation = 'ativo' | 'inativo' | 'devedor';

/** Linha de tutor da API: o cadastro com a contagem de pets, a situação e a unidade. */
export type CustomerRow = Customer & { petCount: number; situation: CustomerSituation; unitName: string };

/** Atendimento no histórico do tutor. */
export interface CustomerVisitRow {
  id: number;
  start: string;
  petName: string;
  serviceNames: string[];
  professionalName: string;
  status: string;
  /** Centavos. */
  price: number;
}

/** Compra no histórico do tutor. */
export interface CustomerSaleRow {
  id: number;
  at: string;
  itemCount: number;
  status: string;
  methods: string[];
  /** Centavos. */
  total: number;
}

/** Histórico do tutor: atendimentos e compras, mais recentes primeiro. */
export interface CustomerHistory {
  visits: CustomerVisitRow[];
  sales: CustomerSaleRow[];
}

/** Endereço de um CEP. */
export interface CepAddress {
  cep: string;
  street: string;
  district: string;
  city: string;
  state: string;
}

/** Campos do cadastro (inclusão e alteração). */
export interface CustomerFields {
  name: string;
  cpf: string;
  phones: string[];
  email: string;
  cep: string;
  address: string;
  referredBy: number | null;
  marketing: boolean;
  unitId?: number;
}

/** Consulta da lista de tutores. */
export interface CustomerQuery {
  search: string | undefined;
  situation: CustomerSituation | undefined;
  /** Página a partir de 1 (como no endereço). */
  page: number;
  size: PageSize;
  /** Termos com os campos da API. */
  sort: readonly SortTerm[];
}

const sortParam = (terms: readonly SortTerm[]) => terms.map((t) => `${t.field}:${t.desc ? 'desc' : 'asc'}`).join(',');

/** Acesso ao recurso `/tutores`. */
export class CustomersApi {
  /** A instância usada pelos presenters (os testes a espionam). */
  static readonly INSTANCE = new CustomersApi();

  readonly #http = HttpClient.INSTANCE;

  /** Página de tutores. */
  async list(query: CustomerQuery): Promise<Page<CustomerRow>> {
    const params = new URLSearchParams();
    if (query.search) params.set('q', query.search);
    if (query.situation) params.set('situacao', query.situation);
    params.set('page', String(Math.max(0, query.page - 1)));
    params.set('size', String(query.size));
    if (query.sort.length) params.set('sort', sortParam(query.sort));
    return this.#http.request<Page<CustomerRow>>('GET', `/tutores?${params.toString()}`);
  }

  /** Busca curta por nome, CPF ou telefone (seletor de tutor). */
  async search(text: string, size: PageSize = 25): Promise<CustomerRow[]> {
    const params = new URLSearchParams({ q: text, size: String(size), sort: 'name:asc' });
    return (await this.#http.request<Page<CustomerRow>>('GET', `/tutores?${params.toString()}`)).items;
  }

  /** Um tutor. */
  async get(id: number): Promise<CustomerRow> {
    return this.#http.request<CustomerRow>('GET', `/tutores/${id}`);
  }

  /** Cadastra. CPF repetido: 409; campo inválido: 422. */
  async create(fields: CustomerFields): Promise<CustomerRow> {
    return this.#http.request<CustomerRow>('POST', '/tutores', fields);
  }

  /** Altera. */
  async update(id: number, fields: Partial<CustomerFields>): Promise<CustomerRow> {
    return this.#http.request<CustomerRow>('PUT', `/tutores/${id}`, fields);
  }

  /** Exclui. Com atendimentos ou compras: 409. */
  async remove(id: number): Promise<void> {
    await this.#http.request<void>('DELETE', `/tutores/${id}`);
  }

  /** Os pets do tutor. */
  async pets(id: number): Promise<PetRow[]> {
    return this.#http.request<PetRow[]>('GET', `/tutores/${id}/pets`);
  }

  /** Atendimentos e compras do tutor. */
  async history(id: number): Promise<CustomerHistory> {
    return this.#http.request<CustomerHistory>('GET', `/tutores/${id}/historico`);
  }

  /** O endereço de um CEP (8 dígitos); fora das faixas conhecidas, 404. */
  async cep(cep: string): Promise<CepAddress> {
    return this.#http.request<CepAddress>('GET', `/cep/${cep}`);
  }

  /** Endereço absoluto de uma imagem que a API dá relativa (`img/...`, `arquivos/...`). */
  imageUrl(relative: string): string {
    return `${this.#http.baseUrl}/${relative}`;
  }
}
