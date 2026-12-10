/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Scope da aba "Prontuário" da ficha do pet: as anotações clínicas e a nova anotação (com anexos).
 */
import { t } from '../../../../i18n/i18n';
import { Observable, observe, Scope } from 'wdc-cube';

/** Um anexo (exame em PDF ou imagem). */
export interface AttachmentItem {
  id: number;
  name: string;
  /** Endereço absoluto para abrir. */
  url: string;
}

/** Uma anotação do prontuário. */
@Observable
export class MedicalNoteScope extends Scope {
  @observe() whenLabel = '';
  @observe() vetName = '';
  /** HTML sanitizado pelo servidor (a view sanitiza de novo ao mostrar). */
  @observe() html = '';
  @observe() attachments: AttachmentItem[] = [];
}

/** Aba "Prontuário". */
@Observable
export class PetNotesTabScope extends Scope {
  @observe() notes: MedicalNoteScope[] = [];
  @observe() loading = false;
  @observe() error?: string;
  /** O perfil escreve no prontuário (veterinário, gerente). */
  @observe() canWrite = false;
  /** A anotação em edição (HTML do editor). */
  @observe() draft = '';
  /** Anexos já enviados da anotação em edição. */
  @observe() draftAttachments: AttachmentItem[] = [];
  @observe() saving = false;
  /** Falha ao salvar (mantida, regra 18). */
  @observe({ kept: true }) saveError?: string;

  /** Espelho do editor (sem guarda). */
  onSyncDraft = Scope.SYNC_ACTION_STRING;
  /** Grava a anotação. */
  onSave = Scope.ASYNC_ACTION;
  /** Descarta a anotação em edição. */
  onDiscard = Scope.ASYNC_ACTION;
  /** Tira um anexo da anotação em edição. */
  onRemoveAttachment = Scope.ASYNC_ACTION_NUMBER;
  onRetry = Scope.ASYNC_ACTION;

  /**
   * Envia um anexo (serviço para a zona de arquivos): devolve o que o servidor respondeu, ou falha;
   * o anexo aceito entra na anotação em edição.
   */
  uploadAttachment: (file: Blob, name: string) => Promise<unknown> = async () => undefined;

  /** A anotação tem texto (o editor vazio deixa só marcas). */
  get hasDraft(): boolean {
    return (
      this.draft
        .replace(/<[^>]*>/g, '')
        .replace(/&nbsp;/g, ' ')
        .trim().length > 0
    );
  }

  /** "12 anotações". */
  get countLabel(): string {
    return t('pets.notes.count', { count: this.notes.length });
  }
}
