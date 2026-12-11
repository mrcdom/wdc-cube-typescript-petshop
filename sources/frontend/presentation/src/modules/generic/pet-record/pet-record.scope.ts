/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Scope da ficha do pet (genérico): o cabeçalho do pet e as abas.
 */
import { t } from '../../../i18n/i18n';
import { Observable, observe, Scope } from 'wdc-cube';
import { PET_RECORD_TABS, type PetRecordTab } from './pet-record.contract';

/** Rótulo de cada aba. */
export const PET_RECORD_TAB_LABELS: Record<PetRecordTab, string> = {
  get resumo() {
    return t('pets.record.tabs.resumo');
  },
  get dados() {
    return t('pets.record.tabs.dados');
  },
  get vacinas() {
    return t('pets.record.tabs.vacinas');
  },
  get prontuario() {
    return t('pets.record.tabs.prontuario');
  },
  get weight() {
    return t('pets.record.tabs.weight');
  },
  get genealogia() {
    return t('pets.record.tabs.genealogia');
  },
  get fotos() {
    return t('pets.record.tabs.fotos');
  },
};

/** A ficha do pet: resumo, dados, vacinas, prontuário, peso, genealogia e fotos. */
@Observable
export class PetRecordScope extends Scope {
  /** De onde se chegou ("Pets", "Ficha do tutor"). */
  @observe() origin = '';
  /** Pet (do endereço); sem ele, o cadastro de um novo. */
  @observe() petId?: number;
  @observe() name = '';
  /** "Cão · Labrador". */
  @observe() kindLabel = '';
  /** "Macho · 3 anos · Grande". */
  @observe() detailLabel = '';
  @observe() photoUrl = '';
  @observe() customerId?: number;
  @observe() customerName = '';
  /** Dá para abrir a ficha do tutor daqui (a montagem da lista de pets). */
  @observe() canOpenCustomer = false;
  @observe() loading = false;
  @observe() error?: string;
  /** Aba ativa (do endereço). */
  @observe() recordTab: PetRecordTab = 'resumo';
  /** O scope da aba ativa. */
  @observe() tabBody?: Scope;

  /** Troca de aba (mesmo place: só o endereço muda). */
  onSelectTab = Scope.ASYNC_ACTION_ONE<PetRecordTab>();
  /** Volta ao dono da montagem. */
  onBack = Scope.ASYNC_ACTION;
  /** Abre a ficha do tutor. */
  onOpenCustomer = Scope.ASYNC_ACTION;
  onRetry = Scope.ASYNC_ACTION;

  /** Cadastro de um pet novo. */
  get isNew(): boolean {
    return this.petId === undefined;
  }

  /** As abas da barra: no cadastro novo, só "Dados". */
  get tabs(): { code: PetRecordTab; label: string }[] {
    const codes: readonly PetRecordTab[] = this.isNew ? ['dados'] : PET_RECORD_TABS;
    return codes.map((code) => ({ code, label: PET_RECORD_TAB_LABELS[code] }));
  }

  /** Posição da aba ativa na barra. */
  get tabIndex(): number {
    return Math.max(
      0,
      this.tabs.findIndex((tab) => tab.code === this.recordTab),
    );
  }

  /** Título: o nome, ou "Novo pet". */
  get title(): string {
    return this.isNew ? t('pets.record.newPet') : this.name || t('pets.record.pet');
  }
}
