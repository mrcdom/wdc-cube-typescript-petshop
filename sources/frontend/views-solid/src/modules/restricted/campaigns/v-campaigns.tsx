/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Campaigns: filter by status and the cards with banner; the editor (dialog) with the tabs Content (title and
 * e-mail in the rich editor), Audience (filters, total, sample and who receives the test) and Preview.
 */
import type { ViewFactory } from 'wdc-cube-solid';
import { CampaignEditorScope, CampaignsScope } from 'petshop-frontend-presentation/campaigns';
import { DIALOG_SIZES } from '../../v-root';
import { CampaignsView } from './v-campaigns/v-campaigns';
import { CampaignEditorView } from './v-campaigns/v-campaign-editor';
import './campaigns.css';

export { CampaignsView } from './v-campaigns/v-campaigns';
export { CampaignEditorView } from './v-campaigns/v-campaign-editor';

/** Registers the campaign views. */
export function registerViews(rv: typeof ViewFactory.register): void {
  rv(CampaignsScope, CampaignsView);
  rv(CampaignEditorScope, CampaignEditorView);
  DIALOG_SIZES.set(CampaignEditorScope, 'lg');
}
