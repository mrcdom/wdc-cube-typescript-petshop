/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Address form in the minimal shape (pattern 9.4): the address is the owner's state, which shows it with
 * `show()` and reads it with `read()` when saving; `onChange` tells the owner the address to save changed (what the
 * user typed, or the street and district a CEP lookup filled in), so a form can mark its draft. A complete CEP looks
 * up street, district, city and state (`GET /cep/:cep`).
 *
 * The registration keeps the address in a single line (`Rua, 123, apto 4 — Bairro`): composing and reading
 * that line live here, in a single place (rule 13).
 */
import { ChildPresenter, untracked, type IChildOwner } from 'wdc-cube';
import { ApiError } from '../../domain/index';
import { AddressFormScope, COMPLEMENT_MAX } from './address-form.scope';
import { apiSession } from '../../infra/index';
import { CepGet } from 'petshop-shared-api';

/** The address as the registration keeps it. */
export interface AddressValue {
  /** CEP, digits only (empty without a CEP). */
  cep: string;
  /** The address line. */
  address: string;
}

/** The parts of an address line. */
export interface AddressParts {
  street: string;
  number: string;
  complement: string;
  district: string;
}

const SEPARATOR = ' — ';

/** Reads the line `Rua, 123, apto 4 — Bairro` into the parts (whatever does not follow the shape goes to the street). */
export function parseAddress(line: string): AddressParts {
  const [left = '', district = ''] = line.split(SEPARATOR);
  const [street = '', number = '', ...rest] = left.split(',').map((part) => part.trim());
  return { street, number, complement: rest.join(', '), district: district.trim() };
}

/** Writes the parts into the registration line (the empty ones are left out). */
export function composeAddress(parts: AddressParts): string {
  const left = [parts.street, parts.number, parts.complement]
    .map((part) => part.trim())
    .filter(Boolean)
    .join(', ');
  const district = parts.district.trim();
  return district ? `${left}${SEPARATOR}${district}` : left;
}

/** What the address form tells the owner. */
export interface AddressFormHandlers {
  /**
   * The address to save (`read()`) changed by the user's hand: typing, or a lookup the user asked for. Not called by
   * `show()` nor by the city and state a lookup completes (they are not saved). Runs inside the typing mirror
   * (outside the journal) or the lookup's action: the owner only marks its state (a `dirty` flag).
   */
  onChange?: () => void;
}

/** Address form. */
export class AddressFormPresenter extends ChildPresenter<IChildOwner, AddressFormScope> {
  /** Ticket of the CEP request: only counts up (rule 6). */
  private pending = 0;
  private readonly lookup = this.action(() => this.findCep());
  private readonly completion = this.action(() => this.findCep(false));

  /**
   * @param owner - The host: the form redraws in its cycle and is released with it.
   * @param handlers - What the owner wants to know (the address changed).
   */
  constructor(
    owner: IChildOwner,
    private readonly handlers: AddressFormHandlers = {},
  ) {
    // new object: outside the flip journal (see NEW_SCOPE_NOTE in modules/links.ts)
    super(
      owner,
      untracked(() => new AddressFormScope()),
    );
    this.scope.onLookup = this.lookup;
    this.scope.onSyncCep = (cep) => this.syncCep(cep);
    this.scope.onSyncStreet = (text) => this.mirror(() => (this.scope.street = text.slice(0, 80)));
    this.scope.onSyncNumber = (text) => this.mirror(() => (this.scope.number = text.slice(0, 10)));
    this.scope.onSyncComplement = (text) => this.mirror(() => (this.scope.complement = text.slice(0, COMPLEMENT_MAX)));
    this.scope.onSyncDistrict = (text) => this.mirror(() => (this.scope.district = text.slice(0, 60)));
  }

  /** A write that tells the owner when the address to save changed (the field echoes the value when bound: no change). */
  private changing(write: () => void): void {
    const before = this.signature();
    write();
    if (this.signature() !== before) this.handlers.onChange?.();
  }

  /** A typing mirror: immediate, outside the journal (rule 18). */
  private mirror(write: () => void): void {
    untracked(() => this.changing(write));
  }

  /** What `read()` would give, as one text. */
  private signature(): string {
    const { cep, address } = this.read();
    return `${cep}|${address}`;
  }

  /** Shows the stored address. With a CEP, fills in city and state (read-only) through the lookup. */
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
   * Fills in city and state of a CEP already shown, without changing what was typed. It is an action: it enters the
   * queue; whoever calls it from inside another action does not wait for it (rule 19).
   */
  complete(): void {
    if (this.scope.cep.length === 8 && !this.scope.city) void this.completion();
  }

  /** The address to save. */
  read(): AddressValue {
    const s = this.scope;
    return { cep: s.cep, address: composeAddress(s) };
  }

  /** Marks that the owner tried to save (the empty required fields flag). */
  submit(): boolean {
    this.scope.submitted = true;
    return this.scope.valid;
  }

  /** Read-only. */
  setReadOnly(readOnly: boolean): void {
    this.scope.readOnly = readOnly;
  }

  private syncCep(raw: string): void {
    const cep = raw.replace(/\D/g, '').slice(0, 8);
    const changed = cep !== this.scope.cep;
    this.mirror(() => {
      this.scope.cep = cep;
      if (changed) this.scope.cepUnknown = false;
    });
    // a complete CEP looks up the address: through the action, which enters the queue like any outside request
    if (changed && cep.length === 8) void this.lookup();
  }

  /** Looks up the CEP; with `fill`, fills in street and district (without erasing what was already typed in them). */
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
        this.changing(() => {
          this.scope.street = found.street;
          this.scope.district = found.district;
        });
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
