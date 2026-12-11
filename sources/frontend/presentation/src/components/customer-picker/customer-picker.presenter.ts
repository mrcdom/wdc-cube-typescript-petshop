/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Customer picker in the minimal shape (pattern 9.4): the chosen one is the owner's state, which reads it in
 * `applyParameters`, publishes it (if that is the case) and calls `show()` for the picker to draw. The search is a
 * query with no effect on the scope (`find`), used by the combo as the provider of the on-demand items: nothing
 * writes to the scope after a network response, so there is no turn to compete for (rule 19).
 */
import { ChildPresenter, untracked, type IChildOwner } from 'wdc-cube';
import { formatCpf, formatPhone } from '../../domain/index';
import type { OwnerHandler } from '../owner-handler';
import { CustomerPickerScope, type CustomerOption } from './customer-picker.scope';
import { apiSession } from '../../infra/index';
import { CustomerQuery, type CustomerRow } from 'petshop-shared-api';

/** Text of a customer's option. */
export function customerOptionLabel(row: Pick<CustomerRow, 'name' | 'cpf' | 'phones'>): string {
  const extra = row.cpf ? formatCpf(row.cpf) : row.phones[0] ? formatPhone(row.phones[0]) : '';
  return extra ? `${row.name} · ${extra}` : row.name;
}

/**
 * What the picker tells the owner. Picking and CLEARING are mandatory: an owner that forgot the clearing
 * would let the combo's "x" erase only the text, with the customer still in its state (it happened in the POS).
 * They run inside the picker's action, which reports the failure (`OwnerHandler`).
 */
export interface CustomerPickerHandlers {
  /** The user picked a customer. */
  onChange: OwnerHandler<[number]>;
  /** The user cleared the choice: the owner removes the customer from its state. */
  onClear: OwnerHandler;
  /** Customer not to offer (the customer themselves, in the referral). */
  exclude?: () => number | undefined;
}

/** Customer picker. */
export class CustomerPickerPresenter extends ChildPresenter<IChildOwner, CustomerPickerScope> {
  /** Texts of the options already offered (the choice shows the text without a new query). */
  private readonly labels = new Map<number, string>();

  /**
   * @param owner - The host: the picker redraws in its cycle and is released with it.
   * @param handlers - Pick and clear (both mandatory) and the customer to exclude.
   */
  constructor(owner: IChildOwner, handlers: CustomerPickerHandlers) {
    // new object: outside the flip journal (see NEW_SCOPE_NOTE in modules/links.ts)
    super(
      owner,
      untracked(() => new CustomerPickerScope()),
    );
    this.scope.onSyncText = (text) => untracked(() => (this.scope.text = text));
    const change = this.action((id: number) => handlers.onChange(id));
    const clear = this.action(() => handlers.onClear());
    this.scope.onPick = async (id) => {
      // what the user picked shows right away, like what they type (outside the journal, rule 18); the owner
      // is notified on the action's turn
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

  /** Shows the chosen one; the same value changes nothing. */
  show(selectedId: number | undefined, label?: string): void {
    if (this.scope.selectedId !== selectedId) this.scope.selectedId = selectedId;
    const text = selectedId === undefined ? '' : (label ?? this.scope.selectedLabel);
    if (this.scope.selectedLabel !== text) this.scope.selectedLabel = text;
  }

  /** Read-only (profile without write access). */
  setReadOnly(readOnly: boolean): void {
    this.scope.readOnly = readOnly;
  }

  /** Search: name, CPF or phone; at least 2 letters. */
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
