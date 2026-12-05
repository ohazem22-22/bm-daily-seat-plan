import type { Config, Context } from '@netlify/functions';
import { getSeatPlanStore } from '../../shared/netlifyBlobsStore';
import { SEAT_PLAN_BLOB_KEY, netlifyJson } from '../../shared/seatPlanCore';
import type { MetaResponse, StoredSeatPlan } from '../../shared/types';

export default async (_req: Request, context: Context) => {
  const store = getSeatPlanStore(context);
  const plan = (await store.get(SEAT_PLAN_BLOB_KEY, { type: 'json' })) as StoredSeatPlan | null;

  const meta: MetaResponse = {
    date: plan?.date ?? null,
    updatedAt: plan?.updatedAt ?? null,
    totalAgents: Array.isArray(plan?.rows) ? plan.rows.length : 0,
  };

  return netlifyJson(meta, 200);
};

export const config: Config = {
  path: '/api/meta',
  method: 'GET',
};
