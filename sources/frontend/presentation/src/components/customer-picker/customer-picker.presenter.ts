/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Seletor de tutor na forma mínima (padrão 9.4): o escolhido é estado do dono, que o lê em
 * `applyParameters`, publica (se for o caso) e chama `show()` para o seletor desenhar. A busca é uma
 * consulta sem efeito no scope (`find`), usada pela combo como provedor dos itens sob demanda: nada
 * escreve no scope depois de uma resposta da rede, então não há vez a disputar (regra 19).
 */
import { ChildPresenter, untracked, type IChildOwner } from 'wdc-cube';
import { formatCpf, formatPhone } from '../../domain/index';
import type { OwnerHandler } from '../owner-handler';
import { CustomerPickerScope, type CustomerOption } from './customer-picker.scope';
import { apiSession } from '../../infra/index';
import { CustomerQuery, type CustomerRow } from 'petshop-shared-api';

/** Texto da opção de um tutor. */
export function customerOptionLabel(row: Pick<CustomerRow, 'name' | 'cpf' | 'phones'>): string {
  const extra = row.cpf ? formatCpf(row.cpf) : row.phones[0] ? formatPhone(row.phones[0]) : '';
  return extra ? `${row.name} · ${extra}` : row.name;
}

/**
 * O que o seletor avisa ao dono. Escolher e LIMPAR são obrigatórios: um dono que esquecesse a limpeza
 * deixaria o "x" da combo apagar só o texto, com o tutor ainda no estado dele (já aconteceu no PDV).
 * Rodam dentro da ação do seletor, que relata a falha (`OwnerHandler`).
 */
export interface CustomerPickerHandlers {
  /** O usuário escolheu um tutor. */
  onChange: OwnerHandler<[number]>;
  /** O usuário limpou a escolha: o dono tira o tutor do seu estado. */
  onClear: OwnerHandler;
  /** Tutor a não oferecer (o próprio, na indicação). */
  exclude?: () => number | undefined;
}

/** Seletor de tutor. */
export class CustomerPickerPresenter extends ChildPresenter<IChildOwner, CustomerPickerScope> {
  /** Textos das opções já oferecidas (a escolha mostra o texto sem nova consulta). */
  private readonly labels = new Map<number, string>();

  /**
   * @param owner - Quem hospeda: o seletor redesenha no ciclo dele e é liberado com ele.
   * @param handlers - Escolha e limpeza (ambas obrigatórias) e o tutor a excluir.
   */
  constructor(owner: IChildOwner, handlers: CustomerPickerHandlers) {
    // objeto novo: fora do diário do flip (ver NEW_SCOPE_NOTE em modules/links.ts)
    super(
      owner,
      untracked(() => new CustomerPickerScope()),
    );
    this.scope.onSyncText = (text) => untracked(() => (this.scope.text = text));
    const change = this.action((id: number) => handlers.onChange(id));
    const clear = this.action(() => handlers.onClear());
    this.scope.onPick = async (id) => {
      // o que o usuário escolheu aparece já, como o que ele digita (fora do diário, regra 18); o dono
      // é avisado na vez da ação
      untracked(() => {
        this.scope.selectedId = id;
        this.scope.selectedLabel = this.labels.get(id) ?? this.scope.selectedLabel;
      });
      await change(id);
    };
    this.scope.onClear = async () => {
      untracked(() => {
        this.scope.selectedId = undefined;
        this.scope.selectedLabel = '';
      });
      await clear();
    };
    this.scope.find = async (text) => this.find(text, handlers.exclude?.());
  }

  /** Mostra o escolhido; o mesmo valor não muda nada. */
  show(selectedId: number | undefined, label?: string): void {
    if (this.scope.selectedId !== selectedId) this.scope.selectedId = selectedId;
    const text = selectedId === undefined ? '' : (label ?? this.scope.selectedLabel);
    if (this.scope.selectedLabel !== text) this.scope.selectedLabel = text;
  }

  /** Só leitura (perfil sem escrita). */
  setReadOnly(readOnly: boolean): void {
    this.scope.readOnly = readOnly;
  }

  /** Busca: nome, CPF ou telefone; ao menos 2 letras. */
  private async find(text: string, exclude: number | undefined): Promise<CustomerOption[]> {
    const query = text.trim();
    if (query.length < 2) return [];
    const rows = (
      await new CustomerQuery()
        .search(query)
        .size(25)
        .sort([{ field: 'name', desc: false }])
        .run(apiSession())
    ).page.items;
    const found = rows.filter((row) => row.id !== exclude).map((row) => ({ id: row.id, label: customerOptionLabel(row) }));
    for (const option of found) this.labels.set(option.id, option.label);
    return found;
  }
}
