/*
 * Campaigns: list filtered in the address, editor as a dialog place (campaign and tab in the address), saving
 * notifies the list, opening and closing does not reload, deleting asks for confirmation.
 */
import { CampaignAudience, CampaignCreate, CampaignDelete, CampaignGet, CampaignQuery, CampaignUpdate, type CampaignDraft } from 'petshop-shared-api';
import { CampaignEditorScope, CampaignsScope, type CampaignSummary } from 'petshop-frontend-presentation/campaigns';
import type { Campaign } from 'petshop-frontend-presentation/domain';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { mockAction, screenOf, sessionOf, startPetshop } from './harness';

afterEach(() => vi.restoreAllMocks());

const summary = (id: number, status: Campaign['status'] = 'draft'): CampaignSummary => ({
  id,
  title: `Campanha ${id}`,
  html: '<p>oi</p>',
  bannerId: id,
  audienceFilter: 'species=cat;marketing=1',
  status,
  recipientCount: status === 'draft' ? 0 : 1234,
  bannerUrl: `img/banner/${id}.svg`,
});

const full = (id: number, status: Campaign['status'] = 'draft'): Campaign => {
  const { recipientCount: _count, bannerUrl: _url, ...rest } = summary(id, status);
  return { ...rest, recipientIds: status === 'draft' ? [] : [1, 2, 3] };
};

async function start(location: string) {
  const list = mockAction(CampaignQuery, (action) => {
    const status = action.queryParams['status'];
    return { campaigns: [summary(1), summary(2, 'sent')].filter((c) => !status || c.status === status) };
  });
  const get = mockAction(CampaignGet, (action) => {
    const id = Number(action.pathParams['id']);
    return { campaign: full(id, id === 2 ? 'sent' : 'draft') };
  });
  const saved = (id: number, draft: CampaignDraft) => ({ campaign: { ...full(id), ...draft, recipientIds: draft.status === 'scheduled' ? [5, 6] : [] } });
  const create = mockAction(CampaignCreate, (action) => saved(99, action.body as CampaignDraft));
  const update = mockAction(CampaignUpdate, (action) => saved(Number(action.pathParams['id']), action.body as CampaignDraft));
  const remove = mockAction(CampaignDelete, () => ({}));
  const audience = mockAction(CampaignAudience, () => ({
    preview: {
      audienceFilter: 'species=cat',
      total: 321,
      sample: [
        {
          id: 7,
          name: 'Ana',
          cpf: '',
          phones: [],
          email: 'a@x',
          cep: '',
          address: '',
          referredBy: null,
          marketing: true,
          balance: 0,
          unitId: 1,
          createdAt: '2026-01-01T10:00',
          unitName: 'São Paulo',
          situation: 'active' as const,
          petCount: 2,
        },
      ],
    },
  }));
  const h = await startPetshop(location, { session: sessionOf('manager') });
  return { h, list, get, create, update, remove, audience, screen: () => screenOf(h) as CampaignsScope };
}

describe('campaigns', () => {
  it('list: filter in the address, rows with the audience in words', async () => {
    const { h, list, screen } = await start('/store/campaigns?cma=sent');
    expect(h.history.token).toBe('/store/campaigns?cma=sent');
    expect(list).toHaveBeenCalledWith(expect.objectContaining({ queryParams: { status: 'sent' } }));
    const row = screen().rows[0]!;
    expect(row.title).toBe('Campanha 2');
    expect(row.audience).toBe('Gatos · só quem aceita e-mail');
    expect(row.recipientsLabel).toBe('1.234 destinatários');
    await screen().onFilter('');
    await h.settle();
    expect(h.history.token).toBe('/store/campaigns');
    expect(screen().rows).toHaveLength(2);
    h.release();
  });

  it('opening and closing the editor does not reload the list (the same row)', async () => {
    const { h, list, screen } = await start('/store/campaigns');
    const first = screen().rows[0]!;
    await first.onOpen();
    await h.settle();
    expect(h.history.token).toBe('/store/campaigns/editor?eda=1');
    const editor = h.scope.dialog as CampaignEditorScope;
    expect(editor).toBeInstanceOf(CampaignEditorScope);
    expect(editor.subject).toBe('Campanha 1');
    expect(editor.speciesIndex).toBe(2); // cats
    await editor.onClose();
    await h.settle();
    expect(h.history.token).toBe('/store/campaigns');
    expect(h.scope.dialog).toBeUndefined();
    expect(screen().rows[0]).toBe(first);
    expect(list).toHaveBeenCalledTimes(1);
    h.release();
  });

  it('pasted link to the editor: campaign and tab; a sent one is read-only', async () => {
    const { h, screen } = await start('/store/campaigns/editor?eda=2&edb=preview');
    expect(h.history.token).toBe('/store/campaigns/editor?eda=2&edb=preview');
    expect(screen()).toBeInstanceOf(CampaignsScope);
    const editor = h.scope.dialog as CampaignEditorScope;
    expect(editor.tab).toBe('preview');
    expect(editor.readOnly).toBe(true);
    expect(editor.previewHtml).toContain('img/banner/2.svg');
    await editor.onSelectTab('audience');
    await h.settle();
    expect(h.history.token).toBe('/store/campaigns/editor?eda=2&edb=audience');
    h.release();
  });

  it('new campaign: saving puts the id in the address and notifies the list', async () => {
    const { h, list, create, update } = await start('/store/campaigns/editor');
    const editor = h.scope.dialog as CampaignEditorScope;
    expect(editor.title).toBe('Nova campanha');
    await editor.onSave();
    await h.settle();
    expect(editor.message).toMatch(/título/);
    expect(create).not.toHaveBeenCalled();
    expect(update).not.toHaveBeenCalled();

    editor.onSyncSubject('Banho de verão');
    editor.onSyncSpecies(1); // dogs
    await editor.onSave();
    await h.settle();
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({ body: expect.objectContaining({ title: 'Banho de verão', audienceFilter: 'species=dog;marketing=1', status: 'draft' }) }),
    );
    expect(h.history.token).toBe('/store/campaigns/editor?eda=99');
    expect(editor.message).toBe('Rascunho salvo.');
    expect(list).toHaveBeenCalledTimes(2);
    h.release();
  });

  it('saving an existing campaign keeps its banner', async () => {
    const { h, update } = await start('/store/campaigns/editor?eda=1');
    const editor = h.scope.dialog as CampaignEditorScope;
    editor.onSyncSubject('Campanha 1 revista');
    await editor.onSave();
    await h.settle();
    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({ pathParams: { id: 1 }, body: expect.objectContaining({ title: 'Campanha 1 revista', bannerId: 1 }) }),
    );
    expect(editor.previewHtml).toContain('img/banner/1.svg');
    h.release();
  });

  it('audience: calculating shows total and sample; test for the checked ones', async () => {
    const { h, audience } = await start('/store/campaigns/editor?eda=1&edb=audience');
    const editor = h.scope.dialog as CampaignEditorScope;
    await editor.onCalculate();
    await h.settle();
    expect(audience).toHaveBeenCalledWith(expect.objectContaining({ pathParams: { id: 1 }, body: { audienceFilter: 'species=cat;marketing=1' } }));
    expect(editor.audienceLabel).toBe('321 tutores recebem esta campanha.');
    expect(editor.recipients.map((r) => r.name)).toEqual(['Ana']);
    editor.onSyncTestIds([7]);
    await editor.onSendTest();
    await h.settle();
    expect(editor.message).toMatch(/1 tutor/);
    h.release();
  });

  it('deleting asks for confirmation, notifies the list and closes', async () => {
    const { h, list, remove } = await start('/store/campaigns/editor?eda=1');
    const editor = h.scope.dialog as CampaignEditorScope;
    await editor.onAskDelete();
    await h.settle();
    expect(editor.confirmingDelete).toBe(true);
    await editor.onDelete();
    await h.settle();
    expect(remove).toHaveBeenCalledWith(expect.objectContaining({ pathParams: { id: 1 } }));
    expect(h.history.token).toBe('/store/campaigns');
    expect(h.scope.dialog).toBeUndefined();
    expect(list).toHaveBeenCalledTimes(2);
    h.release();
  });
});
