import { Env, SEAT_PLAN_KV_KEY, jsonResponse } from '../../shared/cfHelpers';
import { MetaResponse, StoredSeatPlan } from '../../shared/types';

export const onRequestGet: PagesFunction<Env> = async ({ env }) => {
  const plan = await env.SEAT_PLAN_KV.get<StoredSeatPlan>(SEAT_PLAN_KV_KEY, 'json');

  const meta: MetaResponse = {
    date: plan?.date ?? null,
    updatedAt: plan?.updatedAt ?? null,
    totalAgents: Array.isArray(plan?.rows) ? plan.rows.length : 0,
  };

  return jsonResponse(meta);
};
