/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * O que as telas da agenda leem de assuntos ainda não convertidos para ações (busca de tutor, os pets dele e o
 * endereço das imagens), e a consulta à agenda em forma de filtro. Os atendimentos, horários livres e serviços vêm
 * das ações do assunto `schedule` (`petshop-api`).
 */
import { VisitQuery, type FreeSlot, type NewVisit, type ServiceCategory, type VisitRow } from 'petshop-api';
import type { CustomerRow, Page, PetRow } from 'petshop-contract';
import { apiSession, HttpClient } from '../../../../infra/index';

export type { FreeSlot, NewVisit, ServiceCategory, VisitRow };

/** Tutor encontrado na busca (o que a agenda lê da linha de tutor). */
export type CustomerHit = Pick<CustomerRow, 'id' | 'name' | 'cpf' | 'phones' | 'petCount'>;

/** Pet de um tutor (o que a agenda lê da linha de pet). */
export type PetHit = Pick<PetRow, 'id' | 'name' | 'customerId' | 'speciesName' | 'breedName' | 'size' | 'sex' | 'birth' | 'photoUrl'>;

/** Filtros da consulta à agenda. */
export interface ScheduleQuery {
  unitId: number;
  from: string;
  to: string;
  professionalId?: number | undefined;
  kind?: string | undefined;
  /** Situações, separadas por vírgula. */
  statuses?: string | undefined;
}

/** Atendimentos da unidade no intervalo (datas inclusivas), pela ação `VisitQuery`. */
export async function queryVisits(q: ScheduleQuery): Promise<VisitRow[]> {
  const action = new VisitQuery().unit(q.unitId).from(q.from).to(q.to).professional(q.professionalId).category(q.kind).statuses(q.statuses);
  return (await action.run(apiSession())).visits;
}

const query = (entries: Record<string, string | number | undefined>) => {
  const params = new URLSearchParams();
  for (const [name, value] of Object.entries(entries)) if (value !== undefined && value !== '') params.set(name, String(value));
  const text = params.toString();
  return text ? `?${text}` : '';
};

/** O que a agenda lê de tutores, pets e imagens (até esses assuntos virarem ações). */
export class ScheduleApi {
  /** A instância usada pelos presenters (os testes a espionam). */
  static readonly INSTANCE = new ScheduleApi();

  readonly #http = HttpClient.INSTANCE;

  /** Busca tutores por nome, CPF, e-mail ou telefone. */
  searchCustomers(text: string, size: 25 | 50 | 100 = 25): Promise<Page<CustomerHit>> {
    return this.#http.request<Page<CustomerHit>>('GET', `/tutores${query({ q: text.trim(), size, sort: 'name:asc' })}`);
  }

  /** Um tutor. */
  customer(id: number): Promise<CustomerHit> {
    return this.#http.request<CustomerHit>('GET', `/tutores/${id}`);
  }

  /** Os pets de um tutor. */
  petsOf(customerId: number): Promise<PetHit[]> {
    return this.#http.request<PetHit[]>('GET', `/tutores/${customerId}/pets`);
  }

  /** Endereço de uma imagem da API (`img/pet/1.svg`, `arquivos/9`), para a view. */
  assetUrl(path: string): string {
    return `${this.#http.baseUrl}/${path}`;
  }
}
