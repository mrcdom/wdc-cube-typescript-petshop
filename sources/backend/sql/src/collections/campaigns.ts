/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * O mapeamento da coleção `campaigns`: os campos do registro e os critérios.
 */
import type { CollectionDef } from './collection-def';

export const campaigns: CollectionDef = {
  fields: ['id:id', 'title:text', 'html:text', 'bannerId:ref', 'audienceFilter:text', 'recipientIds:json', 'status:text'],
  criteria: { campaignId: 'id', status: 'status', bannerId: 'bannerId' },
};
