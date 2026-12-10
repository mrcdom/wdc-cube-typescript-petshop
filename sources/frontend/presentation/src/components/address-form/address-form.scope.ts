/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Scope do formulário de endereço (CEP; tutor, fornecedor, unidade).
 */
import { Observable, observe, Scope } from 'wdc-cube';
import { formatCep } from '../../domain/index';
import { t } from '../../i18n/i18n';

/** Limite do complemento (o contador da view mostra "n/80"). */
export const COMPLEMENT_MAX = 80;

/** Formulário de endereço. */
@Observable
export class AddressFormScope extends Scope {
  /** CEP, só dígitos. */
  @observe() cep = '';
  @observe() street = '';
  @observe() number = '';
  @observe() complement = '';
  @observe() district = '';
  /** Cidade e UF: vêm do CEP (somente leitura). */
  @observe() city = '';
  @observe() state = '';
  /** Buscando o CEP. */
  @observe() looking = false;
  /** O CEP completo não foi achado. */
  @observe() cepUnknown = false;
  /** Só leitura (perfil sem escrita). */
  @observe() readOnly = false;
  /** O dono pediu para salvar: os obrigatórios vazios passam a acusar. */
  @observe() submitted = false;

  /** Espelhos da digitação (sem guarda). Um CEP completo dispara a busca do endereço. */
  onSyncCep = Scope.SYNC_ACTION_STRING;
  onSyncStreet = Scope.SYNC_ACTION_STRING;
  onSyncNumber = Scope.SYNC_ACTION_STRING;
  onSyncComplement = Scope.SYNC_ACTION_STRING;
  onSyncDistrict = Scope.SYNC_ACTION_STRING;
  /** Busca o endereço do CEP (ação guardada). */
  onLookup = Scope.ASYNC_ACTION;

  /** CEP para leitura. */
  get cepLabel(): string {
    return formatCep(this.cep);
  }

  /** Cidade/UF para leitura. */
  get cityLabel(): string {
    return this.city ? `${this.city}/${this.state}` : '';
  }

  /** Marca do campo CEP. */
  get cepError(): string | undefined {
    if (this.cepUnknown) return t('components.address.cepNotFound');
    if (this.cep && this.cep.length !== 8) return t('components.address.cepDigits');
    return undefined;
  }

  /** Marca do campo rua: obrigatória quando há CEP. */
  get streetError(): string | undefined {
    return this.submitted && this.cep && !this.street.trim() ? t('components.address.streetRequired') : undefined;
  }

  /** Marca do campo número. */
  get numberError(): string | undefined {
    return this.submitted && this.street.trim() && !this.number.trim() ? t('components.address.numberRequired') : undefined;
  }

  /** O endereço é aceitável para salvar (vazio também é). */
  get valid(): boolean {
    return !this.cepError && !(this.cep && !this.street.trim()) && !(this.street.trim() && !this.number.trim());
  }
}
