/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Formulário de endereço na forma mínima (padrão 9.4): o endereço é estado do dono, que o mostra com
 * `show()` e o lê com `read()` ao salvar. O CEP completo busca rua, bairro, cidade e UF
 * (`GET /cep/:cep`).
 *
 * O cadastro guarda o endereço numa linha só (`Rua, 123, apto 4 — Bairro`): a composição e a leitura
 * dessa linha ficam aqui, num lugar só (regra 13).
 */
import { ChildPresenter, untracked, type IChildOwner } from 'wdc-cube';
import { ApiError } from '../../domain/index';
import { AddressFormScope, COMPLEMENT_MAX } from './address-form.scope';
import { apiSession } from '../../infra/index';
import { CepGet } from 'petshop-shared-api';

/** O endereço como o cadastro o guarda. */
export interface AddressValue {
  /** CEP, só dígitos (vazio sem CEP). */
  cep: string;
  /** A linha do endereço. */
  address: string;
}

/** As partes de uma linha de endereço. */
export interface AddressParts {
  street: string;
  number: string;
  complement: string;
  district: string;
}

const SEPARATOR = ' — ';

/** Lê a linha `Rua, 123, apto 4 — Bairro` nas partes (o que não segue a forma vai para a rua). */
export function parseAddress(line: string): AddressParts {
  const [left = '', district = ''] = line.split(SEPARATOR);
  const [street = '', number = '', ...rest] = left.split(',').map((part) => part.trim());
  return { street, number, complement: rest.join(', '), district: district.trim() };
}

/** Escreve as partes na linha do cadastro (as vazias ficam de fora). */
export function composeAddress(parts: AddressParts): string {
  const left = [parts.street, parts.number, parts.complement]
    .map((part) => part.trim())
    .filter(Boolean)
    .join(', ');
  const district = parts.district.trim();
  return district ? `${left}${SEPARATOR}${district}` : left;
}

/** Formulário de endereço. */
export class AddressFormPresenter extends ChildPresenter<IChildOwner, AddressFormScope> {
  /** Ficha de pedido do CEP: só conta para cima (regra 6). */
  private pending = 0;
  private readonly lookup = this.action(() => this.findCep());
  private readonly completion = this.action(() => this.findCep(false));

  /** @param owner - Quem hospeda: o formulário redesenha no ciclo dele e é liberado com ele. */
  constructor(owner: IChildOwner) {
    // objeto novo: fora do diário do flip (ver NEW_SCOPE_NOTE em modules/links.ts)
    super(
      owner,
      untracked(() => new AddressFormScope()),
    );
    this.scope.onLookup = this.lookup;
    this.scope.onSyncCep = (cep) => this.syncCep(cep);
    this.scope.onSyncStreet = (text) => untracked(() => (this.scope.street = text.slice(0, 80)));
    this.scope.onSyncNumber = (text) => untracked(() => (this.scope.number = text.slice(0, 10)));
    this.scope.onSyncComplement = (text) => untracked(() => (this.scope.complement = text.slice(0, COMPLEMENT_MAX)));
    this.scope.onSyncDistrict = (text) => untracked(() => (this.scope.district = text.slice(0, 60)));
  }

  /** Mostra o endereço guardado. Com CEP, completa cidade e UF (somente leitura) pela busca. */
  show(value: AddressValue): void {
    const parts = parseAddress(value.address);
    const scope = this.scope;
    scope.cep = value.cep;
    scope.street = parts.street;
    scope.number = parts.number;
    scope.complement = parts.complement;
    scope.district = parts.district;
    scope.city = '';
    scope.state = '';
    scope.cepUnknown = false;
    scope.submitted = false;
    this.pending++;
  }

  /**
   * Completa cidade e UF de um CEP já mostrado, sem trocar o que foi digitado. É uma ação: entra na
   * fila; quem a chama de dentro de outra ação não a espera (regra 19).
   */
  complete(): void {
    if (this.scope.cep.length === 8 && !this.scope.city) void this.completion();
  }

  /** O endereço para salvar. */
  read(): AddressValue {
    const s = this.scope;
    return { cep: s.cep, address: composeAddress(s) };
  }

  /** Marca que o dono tentou salvar (os obrigatórios vazios acusam). */
  submit(): boolean {
    this.scope.submitted = true;
    return this.scope.valid;
  }

  /** Só leitura. */
  setReadOnly(readOnly: boolean): void {
    this.scope.readOnly = readOnly;
  }

  private syncCep(raw: string): void {
    const cep = raw.replace(/\D/g, '').slice(0, 8);
    const changed = cep !== this.scope.cep;
    untracked(() => {
      this.scope.cep = cep;
      if (changed) this.scope.cepUnknown = false;
    });
    // o CEP completo busca o endereço: pela ação, que entra na fila como qualquer pedido de fora
    if (changed && cep.length === 8) void this.lookup();
  }

  /** Busca o CEP; com `fill`, preenche rua e bairro (sem apagar o que já foi digitado neles). */
  private async findCep(fill = true): Promise<void> {
    const cep = this.scope.cep;
    if (cep.length !== 8) return;
    const token = ++this.pending;
    this.scope.looking = true;
    try {
      const found = (await new CepGet().cep(cep).run(apiSession())).address;
      if (token !== this.pending) return;
      this.scope.city = found.city;
      this.scope.state = found.state;
      this.scope.cepUnknown = false;
      if (fill) {
        this.scope.street = found.street;
        this.scope.district = found.district;
      }
    } catch (caught) {
      if (token !== this.pending) return;
      if (!(caught instanceof ApiError && caught.status === 404)) throw caught;
      this.scope.city = '';
      this.scope.state = '';
      this.scope.cepUnknown = true;
    } finally {
      if (token === this.pending) this.scope.looking = false;
    }
  }
}
