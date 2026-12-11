/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Campanhas: filtro por situação e os cartões com banner; o editor (diálogo) com as abas Conteúdo (título e
 * e-mail no editor rico), Público (filtros, total, amostra e quem recebe o teste) e Prévia.
 */
import type { ViewFactory } from 'wdc-cube-solid';
import { CampaignEditorScope, CampaignsScope } from 'petshop-frontend-presentation/campaigns';
import { DIALOG_SIZES } from '../../v-root';
import { CampaignsView } from './v-campaigns/v-campaigns';
import { CampaignEditorView } from './v-campaigns/v-campaign-editor';
import './campaigns.css';

export { CampaignsView } from './v-campaigns/v-campaigns';
export { CampaignEditorView } from './v-campaigns/v-campaign-editor';

/** Registra as views de campanhas. */
export function registerViews(rv: typeof ViewFactory.register): void {
  rv(CampaignsScope, CampaignsView);
  rv(CampaignEditorScope, CampaignEditorView);
  DIALOG_SIZES.set(CampaignEditorScope, 'lg');
}
