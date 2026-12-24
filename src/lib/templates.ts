import type { GroupTemplateContext } from '../shared/waTemplates';
import type { AccountPayload, MgmConfig, MgmDisplayPlacement } from '../shared/types';

/** Same context the web's Bot settings uses to fill group templates. */
export function groupContext(acc: AccountPayload | null): GroupTemplateContext {
  const st = acc?.settings || null;
  const raw = (st || {}) as Record<string, unknown>;
  const mgm: Partial<MgmConfig> = {
    enabled: Boolean(raw.mgmEnabled),
    rewardType: raw.mgmRewardType === 'percent' ? 'percent' : 'fixed',
    rewardValue: Number(raw.mgmRewardValue || 50000),
    headline: String(raw.mgmHeadline || ''),
    description: String(raw.mgmDescription || ''),
    displayPlacement: (raw.mgmDisplayPlacement as MgmDisplayPlacement) || 'both',
  };
  return {
    settings: st,
    promo: st,
    mgm,
    rooms: acc?.rooms || [],
    orders: acc?.orders || [],
    finances: acc?.finances || [],
    users: acc?.users || [],
    mgmClaims: acc?.mgmClaims || [],
  };
}
