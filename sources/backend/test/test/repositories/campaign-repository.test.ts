/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Conformance of the campaigns (on each SQL database): the projections (the recipients with their customers, the derived
 * recipient count, the banner), the translatable title, the criteria, paging and the RowCap, the writes with the
 * recipients in cascade, rollback, the delete guard and the projection check.
 */
import { describe, expect, it } from 'vitest';
import { CampaignCriteria, CampaignRepository, fetchAll, type Campaign } from 'petshop-backend-domain';
import { InvalidRequestException, RowCap } from 'wdc-persistence-domain';
import { openRepo, PV } from './support';

/** A campaign of the seed with recipients (sent or scheduled). */
async function withRecipients(repo: Awaited<ReturnType<typeof openRepo>>['repo']): Promise<Campaign> {
  const all = await fetchAll(repo.campaigns, new CampaignCriteria().withProjection({ id: PV.i64, recipientCount: PV.i32 }));
  const found = all.find((c) => (c.recipientCount ?? 0) > 0);
  if (!found) throw new Error('no campaign with recipients in the seed');
  return found;
}

describe('CampaignRepository', () => {
  it('newProjection: the scalar fields and the banner key; no recipients', async () => {
    const { repo } = await openRepo();
    const campaign = (await repo.campaigns.fetchById(1))!;
    expect(Object.keys(campaign).sort()).toEqual(Object.keys(CampaignRepository.newProjection()).sort());
    expect(campaign.recipients).toBeUndefined();
    expect(campaign.banner).toEqual({ id: expect.any(Number) });
    expect(await repo.campaigns.fetchById(9999)).toBeNull();
  });

  it('the recipients in order, each with its customer; the count agrees without reading them', async () => {
    const { repo } = await openRepo();
    const { id, recipientCount } = await withRecipients(repo);
    const campaign = (await repo.campaigns.fetchById(id!, {
      id: PV.i64,
      recipientCount: PV.i32,
      recipients: PV.singletonList({ position: PV.i32, customer: { id: PV.i64, name: PV.str, unit: { id: PV.i64, name: PV.str } } }),
    }))!;
    expect(campaign.recipients).toHaveLength(recipientCount!);
    expect(campaign.recipients!.map((r) => r.position)).toEqual(campaign.recipients!.map((_, i) => i + 1));
    const first = campaign.recipients![0]!.customer!;
    const customer = (await repo.customers.fetchById(first.id!, { id: PV.i64, name: PV.str, unit: { id: PV.i64, name: PV.str } }))!;
    expect(first).toEqual(customer);
    // the way back: a recipient's campaign key
    const back = (await repo.campaigns.fetchById(id!, { id: PV.i64, recipients: PV.singletonList({ campaign: { id: PV.i64 } }) }))!;
    expect(back.recipients!.every((r) => r.campaign?.id === id)).toBe(true);
    // the derived flat list: the same keys in the same order; empty for a campaign without recipients
    const flat = (await repo.campaigns.fetchById(id!, { id: PV.i64, recipientIds: [PV.i64] }))!;
    expect(flat).toEqual({ id, recipientIds: campaign.recipients!.map((r) => r.customer!.id) });
    const empty = await repo.campaigns.fetch(new CampaignCriteria().withProjection({ id: PV.i64, recipientCount: PV.i32, recipientIds: [PV.i64] }));
    for (const c of empty) expect(c.recipientIds).toHaveLength(c.recipientCount!);
    expect(empty.some((c) => c.recipientCount === 0)).toBe(true);
  });

  it('the title in the request language; the criteria (status, banner, anyOf); paging and the RowCap', async () => {
    const { as } = await openRepo();
    const [pt, en] = [as('pt-BR'), as('en-US')];
    expect((await pt.campaigns.fetchById(1))!.title).not.toBe((await en.campaigns.fetchById(1))!.title);
    const all = await fetchAll(pt.campaigns, new CampaignCriteria());
    expect(all.map((c) => c.id)).toEqual([...all.map((c) => c.id!)].sort((a, b) => a - b));
    const drafts = all.filter((c) => c.status === 'draft');
    expect(await pt.campaigns.count(new CampaignCriteria().status().eq('draft'))).toBe(drafts.length);
    expect((await fetchAll(pt.campaigns, new CampaignCriteria().status().ne('draft'))).length).toBe(all.length - drafts.length);
    const banner = all.find((c) => c.banner?.id != null)!.banner!.id!;
    expect((await fetchAll(pt.campaigns, new CampaignCriteria().bannerId().eq(banner))).every((c) => c.banner?.id === banner)).toBe(true);
    const either = new CampaignCriteria().withAnyOf(new CampaignCriteria().campaignId().eq(1), new CampaignCriteria().campaignId().eq(2));
    expect((await fetchAll(pt.campaigns, either)).map((c) => c.id)).toEqual([1, 2]);
    expect((await pt.campaigns.fetch(new CampaignCriteria(), 2, 3)).map((c) => c.id)).toEqual(all.slice(2, 5).map((c) => c.id));
    await expect(pt.campaigns.fetch(new CampaignCriteria(), 0, RowCap.MAX_ROWS + 1)).rejects.toThrow(InvalidRequestException);
    const page = await pt.campaigns.fetchPage(new CampaignCriteria(), 1, 5);
    expect(page.items.map((c) => c.id)).toEqual(all.slice(5, 10).map((c) => c.id));
  });

  it('insert with the recipients in cascade; update writes only the projected fields that changed', async () => {
    const { repo, as } = await openRepo();
    const campaign: Campaign = {
      title: 'Nova',
      html: '<p>oi</p>',
      banner: {},
      audienceFilter: 'marketing=1',
      status: 'scheduled',
      recipients: [{ customer: { id: 3 } }, { customer: { id: 1 } }],
    };
    await repo.transactions.required(() => repo.campaigns.insert(campaign));
    const projection = { ...CampaignRepository.newProjection(), recipientCount: PV.i32, recipients: PV.singletonList({ customer: { id: PV.i64 } }) };
    const stored = (await repo.campaigns.fetchById(campaign.id!, projection))!;
    expect(stored).toMatchObject({ title: 'Nova', status: 'scheduled', recipientCount: 2, recipients: [{ customer: { id: 3 } }, { customer: { id: 1 } }] });
    expect(stored.banner?.id).toBeUndefined();
    // a new one writes the default language too
    expect((await as('it-IT').campaigns.fetchById(campaign.id!))!.title).toBe('Nova');
    // only the title is projected: the status and the recipients stay
    await repo.transactions.required(() =>
      repo.campaigns.update({ ...stored, title: 'Renomeada', status: 'draft', recipients: [] }, stored, { title: PV.str }),
    );
    expect((await repo.campaigns.fetchById(campaign.id!, projection))!).toMatchObject({ title: 'Renomeada', status: 'scheduled', recipientCount: 2 });
    expect((await as('en-US').campaigns.fetchById(campaign.id!))!.title).toBe('Nova');
    // the recipients projected and changed: rewritten; the banner cleared with {}
    const before = (await repo.campaigns.fetchById(campaign.id!, projection))!;
    await repo.transactions.required(() => repo.campaigns.update({ ...before, banner: { id: 2 }, recipients: [{ customer: { id: 5 } }] }, before, projection));
    expect((await repo.campaigns.fetchById(campaign.id!, projection))!).toMatchObject({ banner: { id: 2 }, recipients: [{ customer: { id: 5 } }] });
    const after = (await repo.campaigns.fetchById(campaign.id!, projection))!;
    await repo.transactions.required(() => repo.campaigns.update({ ...after, banner: {}, recipients: [] }, after, projection));
    const cleared = (await repo.campaigns.fetchById(campaign.id!, projection))!;
    expect([cleared.banner?.id, cleared.recipientCount, cleared.recipients]).toEqual([undefined, 0, []]);
    // rolled back: neither the campaign nor its recipients
    const lost: Campaign = { title: 'Perdida', html: '', audienceFilter: '', status: 'sent', recipients: [{ customer: { id: 1 } }] };
    await expect(
      repo.transactions.required(async () => {
        await repo.campaigns.insert(lost);
        throw new Error('rolled back');
      }),
    ).rejects.toThrow('rolled back');
    expect(await repo.campaigns.fetchById(lost.id!)).toBeNull();
  });

  it('delete: refused without a criterion; with one, takes the recipients along', async () => {
    const { repo } = await openRepo();
    await expect(repo.campaigns.delete(new CampaignCriteria())).rejects.toThrow(InvalidRequestException);
    const { id } = await withRecipients(repo);
    const total = await repo.campaigns.count(new CampaignCriteria());
    expect(await repo.transactions.required(() => repo.campaigns.delete(new CampaignCriteria().campaignId().eq(id!)))).toBe(1);
    expect(await repo.campaigns.fetchById(id!)).toBeNull();
    expect(await repo.campaigns.count(new CampaignCriteria())).toBe(total - 1);
    // the same key again (a new campaign with the deleted one's recipients' positions) inserts cleanly
    const again: Campaign = { id: id!, title: 'De novo', html: '', audienceFilter: '', status: 'sent', recipients: [{ customer: { id: 1 } }] };
    await repo.transactions.required(() => repo.campaigns.insert(again));
    expect((await repo.campaigns.fetchById(id!, { id: PV.i64, recipientCount: PV.i32 }))!.recipientCount).toBe(1);
  });

  it("projection check: the recipients of a campaign do not bring the campaign's recipients again", async () => {
    const { repo } = await openRepo();
    const loop: Campaign = { id: PV.i64, recipients: PV.singletonList({ campaign: { id: PV.i64, recipients: PV.singletonList({ position: PV.i32 }) } }) };
    await expect(repo.campaigns.fetch(new CampaignCriteria().withProjection(loop), 0, 1)).rejects.toThrow(InvalidRequestException);
  });
});
