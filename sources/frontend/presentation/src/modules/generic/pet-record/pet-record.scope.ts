/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Scope da ficha do pet (genérico): o cabeçalho do pet e as abas.
 */
import { t } from '../../../i18n/i18n';
import { Observable, observe, Scope } from 'wdc-cube';
import { PET_RECORD_TABS, type PetRecordTab } from './pet-record.contract';

/** Rótulo de cada aba. */
export const PET_RECORD_TAB_LABELS: Record<PetRecordTab, string> = {
  get summary() {
    return t('pets.record.tabs.summary');
  },
  get data() {
    return t('pets.record.tabs.data');
  },
  get vaccines() {
    return t('pets.record.tabs.vaccines');
  },
  get medical_notes() {
    return t('pets.record.tabs.medical_notes');
  },
  get weight() {
    return t('pets.record.tabs.weight');
  },
  get pedigree() {
    return t('pets.record.tabs.pedigree');
  },
  get photos() {
    return t('pets.record.tabs.photos');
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
  @observe() recordTab: PetRecordTab = 'summary';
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
    const codes: readonly PetRecordTab[] = this.isNew ? ['data'] : PET_RECORD_TABS;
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
