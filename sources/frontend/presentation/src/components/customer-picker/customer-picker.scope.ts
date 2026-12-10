/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Scope do seletor de tutor (combo com itens sob demanda; ficha do pet, indicação, agenda/novo, PDV).
 */
import { Observable, observe, Scope } from 'wdc-cube';
import { t } from '../../i18n/i18n';

/** Opção do seletor. */
export interface CustomerOption {
  /** Id. */
  id: number;
  /** Texto da opção ("Nome · CPF"). */
  label: string;
}

/** Seletor de tutor. */
@Observable
export class CustomerPickerScope extends Scope {
  /** Rótulo do campo. */
  @observe() caption = t('components.customerPicker.caption');
  /** Texto do campo vazio. */
  @observe() emptyText = t('components.customerPicker.empty');
  /** Texto digitado (espelho da digitação). */
  @observe() text = '';
  /** Opções da última busca feita pelo dono (a view padrão busca por {@link find}). */
  @observe() options: CustomerOption[] = [];
  /** O escolhido. */
  @observe() selectedId?: number;
  /** Texto do escolhido (o campo mostra antes de qualquer busca). */
  @observe() selectedLabel = '';
  @observe() loading = false;
  /** Só leitura (perfil sem escrita). */
  @observe() readOnly = false;
  /** Falha a mostrar no campo (ex.: obrigatório). */
  @observe() errorMessage?: string;

  /** Espelho da digitação (sem guarda). */
  onSyncText = Scope.SYNC_ACTION_STRING;
  /** Escolha de um tutor da lista. */
  onPick = Scope.ASYNC_ACTION_NUMBER;
  /** Limpa a escolha. */
  onClear = Scope.ASYNC_ACTION;

  /**
   * Consulta (não muda estado nenhum): as opções para o texto digitado. A view a usa como provedor
   * dos itens sob demanda da combo; com menos de 2 letras, não consulta.
   */
  find: (text: string) => Promise<CustomerOption[]> = async () => [];
}
