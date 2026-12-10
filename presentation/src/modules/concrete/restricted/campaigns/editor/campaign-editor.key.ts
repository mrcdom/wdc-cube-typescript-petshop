/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Keys de `/loja/campanhas/editor` (Editor de campanha): o place e os nomes que ele lê e escreve.
 */
import { readChoice, readId } from '../../../../../domain/index';
import type { RootPresenter } from '../../../../root.presenter';
import { CampaignsKeys } from '../campaigns.key';

/** Prefixo dos nomes deste arquivo — único no aplicativo. */
const PREFIX = 'ed';

/** Abas do editor. */
export const EDITOR_TABS = ['conteudo', 'publico', 'previa'] as const;
/** Aba do editor. */
export type EditorTab = (typeof EDITOR_TABS)[number];

/** Parâmetros: vão para o endereço. Código local único NESTE arquivo. */
const P = {
  /** Campanha (sem ela, uma nova). */
  campaign: `${PREFIX}a`,
  /** Aba. */
  tab: `${PREFIX}b`,
} as const;

/** Keys de `/loja/campanhas/editor`. */
export class CampaignEditorKeys extends CampaignsKeys {
  static override readonly place = CampaignsKeys.place.child('editor', async (app: RootPresenter) => {
    const { CampaignEditorPresenter } = await import('./campaign-editor.presenter');
    return new CampaignEditorPresenter(app);
  });

  /** Campanha: id positivo, ou `undefined` (nova). */
  get campaign(): number | undefined {
    return readId(this._intent.getParameterAsString(P.campaign));
  }

  set campaign(value: number | undefined) {
    this._intent.setParameter(P.campaign, value);
  }

  /** Aba: escolha fechada; a padrão (conteúdo) fica fora do endereço. */
  get tab(): EditorTab {
    return readChoice(this._intent.getParameterAsString(P.tab), EDITOR_TABS) ?? 'conteudo';
  }

  set tab(value: EditorTab) {
    this._intent.setParameter(P.tab, value === 'conteudo' ? undefined : value);
  }
}
