import type { Config, Context } from '@netlify/functions';
import { getSeatPlanStore } from '../../shared/netlifyBlobsStore';
import { SEAT_PLAN_BLOB_KEY, netlifyJson, searchSeatPlan } from '../../shared/seatPlanCore';
import type { StoredSeatPlan } from '../../shared/types';

export default async (req: Request, context: Context) => {
  const url = new URL(req.url);
  const rawQuery = url.searchParams.get('q') ?? '';

  const store = getSeatPlanStore(context);
  const plan = (await store.get(SEAT_PLAN_BLOB_KEY, { type: 'json' })) as StoredSeatPlan | null;

  const { status, body } = searchSeatPlan(rawQuery, plan);
  return netlifyJson(body, status);
};

export const config: Config = {
  path: '/api/search',
  method: 'GET',
};
