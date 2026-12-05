import { metric } from '@vercel/functions';
import { netlifyJson, searchSeatPlan } from '../shared/seatPlanCore';
import { readVercelSeatPlan } from '../shared/vercelBlobStore';

export async function GET(request: Request) {
  const startedAt = performance.now();
  let outcome = 'success';

  try {
    const url = new URL(request.url);
    const rawQuery = url.searchParams.get('q') ?? '';
    const plan = await readVercelSeatPlan();
    const { status, body } = searchSeatPlan(rawQuery, plan);
    if (status >= 400) outcome = 'client_error';
    return netlifyJson(body, status);
  } catch (err) {
    outcome = 'error';
    console.error('Vercel /api/search error:', err);
    return netlifyJson(
      { query: '', date: null, updatedAt: null, count: 0, results: [], error: 'حدث خطأ بالخادم' },
      500
    );
  } finally {
    metric('seat_plan.search.requests', 1, { outcome });
    metric('seat_plan.search.duration_ms', performance.now() - startedAt, { outcome });
  }
}
