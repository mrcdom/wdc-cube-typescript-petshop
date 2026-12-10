/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Scope de `/loja/campanhas/editor` (Editor de campanha): conteúdo (título e e-mail), público (filtro, total
 * e amostra) e prévia.
 */
import { Observable, observe, Scope } from 'wdc-cube';
import { I18n, t } from '../../../../../i18n/i18n';
import { CAMPAIGN_STATUS_LABELS } from '../campaigns.scope';

/** Tutor da amostra do público (linha da grade). */
export interface RecipientRow {
  id: number;
  name: string;
  email: string;
  unitName: string;
  situation: string;
  petCount: number;
}

/** Diálogo editor de campanha (`/loja/campanhas/editor`). */
@Observable
export class CampaignEditorScope extends Scope {
  /** Título da janela. */
  @observe() title = t('campaigns.editor.newTitle');
  /** Campanha em edição (vazio: nova). */
  @observe() campaignId?: number;
  /** Aba (do endereço): `conteudo`, `publico` ou `previa`. */
  @observe() tab = 'conteudo';
  @observe() loading = false;

  // Conteúdo
  /** Título da campanha (espelho da digitação). */
  @observe() subject = '';
  /** Corpo do e-mail, em HTML (espelho do editor). */
  @observe() html = '';
  /** Situação gravada. */
  @observe() status = 'rascunho';
  /** Banner da campanha (endereço), ou vazio. */
  @observe() bannerUrl = '';

  // Público
  @observe() speciesOptions: readonly string[] = [];
  @observe() speciesIndex = 0;
  @observe() unitOptions: readonly string[] = [];
  @observe() unitIndex = 0;
  @observe() situationOptions: readonly string[] = [];
  @observe() situationIndex = 0;
  /** Só quem aceita e-mail. */
  @observe() marketing = true;
  /** Público calculado (total). */
  @observe() audienceTotal?: number;
  /** Amostra do público (até 50). */
  @observe() recipients: RecipientRow[] = [];
  @observe() audienceLoading = false;
  /** Tutores escolhidos para o envio de teste. */
  @observe() testIds: number[] = [];

  /** Gravando (os botões esperam). */
  @observe() saving = false;
  /** Pedido de excluir, à espera da confirmação. */
  @observe() confirmingDelete = false;
  /** Aviso do diálogo (gravou, falhou); mantido numa falha de navegação (regra 18). */
  @observe({ kept: true }) message = '';
  /** O aviso é de erro? */
  @observe({ kept: true }) messageIsError = false;

  onSelectTab = Scope.ASYNC_ACTION_STRING;
  onCalculate = Scope.ASYNC_ACTION;
  onSave = Scope.ASYNC_ACTION;
  onSchedule = Scope.ASYNC_ACTION;
  onAskDelete = Scope.ASYNC_ACTION;
  onCancelDelete = Scope.ASYNC_ACTION;
  onDelete = Scope.ASYNC_ACTION;
  onSendTest = Scope.ASYNC_ACTION;
  /** Fecha o diálogo (volta à lista). */
  onClose = Scope.ASYNC_ACTION;

  // Espelhos do que o usuário digita/escolhe (sem guarda, fora do diário).
  onSyncSubject: (value: string) => void = () => {};
  onSyncHtml: (value: string) => void = () => {};
  onSyncSpecies: (index: number) => void = () => {};
  onSyncUnit: (index: number) => void = () => {};
  onSyncSituation: (index: number) => void = () => {};
  onSyncMarketing: (value: boolean) => void = () => {};
  onSyncTestIds: (ids: readonly number[]) => void = () => {};

  /** Enviada não muda mais. */
  get readOnly(): boolean {
    return this.status === 'enviada';
  }

  get statusLabel(): string {
    return CAMPAIGN_STATUS_LABELS[this.status] ?? this.status;
  }

  /** Posição da aba (a barra trabalha por posição). */
  get tabIndex(): number {
    return ['conteudo', 'publico', 'previa'].indexOf(this.tab);
  }

  /** "1.234 tutores recebem esta campanha". */
  get audienceLabel(): string {
    if (this.campaignId === undefined) return t('campaigns.editor.saveFirst');
    if (this.audienceTotal === undefined) return t('campaigns.editor.chooseAudience');
    return t('campaigns.editor.audienceTotal', { count: this.audienceTotal, total: I18n.INSTANCE.number(this.audienceTotal) });
  }

  /** Prévia do e-mail: o banner e o corpo (HTML sanitizado pelo visualizador). */
  get previewHtml(): string {
    const banner = this.bannerUrl ? `<p><img src="${this.bannerUrl}" alt="" style="max-width:100%"></p>` : '';
    return `<div style="font-family:Arial,sans-serif;max-width:640px;margin:0 auto">${banner}${this.html}</div>`;
  }
}
