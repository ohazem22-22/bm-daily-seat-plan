import { metric } from '@vercel/functions';
import { netlifyJson } from '../shared/seatPlanCore';
import type { MetaResponse } from '../shared/types';
import { readVercelSeatPlan } from '../shared/vercelBlobStore';

export async function GET() {
  const startedAt = performance.now();
  let outcome = 'success';

  try {
    const plan = await readVercelSeatPlan();
    const meta: MetaResponse = {
      date: plan?.date ?? null,
      updatedAt: plan?.updatedAt ?? null,
      totalAgents: Array.isArray(plan?.rows) ? plan.rows.length : 0,
    };
    return netlifyJson(meta, 200);
  } catch (err) {
    outcome = 'error';
    console.error('Vercel /api/meta error:', err);
    return netlifyJson({ date: null, updatedAt: null, totalAgents: 0 }, 500);
  } finally {
    metric('seat_plan.meta.requests', 1, { outcome });
    metric('seat_plan.meta.duration_ms', performance.now() - startedAt, { outcome });
  }
}
