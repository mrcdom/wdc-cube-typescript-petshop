/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Superfície pública da área `campaigns` (subcaminho do pacote).
 */
export { AUDIENCE_SITUATIONS, AUDIENCE_SPECIES, describeAudience, parseAudience, writeAudience, type Audience } from './audience';
export { CAMPAIGN_STATUSES, type CampaignStatus, type CampaignSummary } from 'petshop-shared-api';
export type { AudiencePreview } from 'petshop-shared-api';
export { CampaignsKeys } from './campaigns.key';
export { CampaignsPresenter } from './campaigns.presenter';
export { CAMPAIGN_STATUS_LABELS, CampaignRowScope, CampaignsScope, type StatusOption } from './campaigns.scope';
export { CampaignEditorKeys, EDITOR_TABS, type EditorTab } from './editor/campaign-editor.key';
export { CampaignEditorPresenter } from './editor/campaign-editor.presenter';
export { CampaignEditorScope, type RecipientRow } from './editor/campaign-editor.scope';
