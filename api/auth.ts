import { metric } from '@vercel/functions';
import { netlifyJson, verifyPasswordHeader } from '../shared/seatPlanCore';

export async function POST(request: Request) {
  const startedAt = performance.now();
  let outcome = 'success';

  try {
    const auth = await verifyPasswordHeader(request, process.env.ADMIN_PASSWORD);
    if (!auth.ok) {
      outcome = auth.status === 401 ? 'unauthorized' : 'error';
      return netlifyJson({ ok: false, error: auth.error }, auth.status);
    }
    return netlifyJson({ ok: true }, 200);
  } catch (err) {
    outcome = 'error';
    console.error('Vercel /api/auth error:', err);
    return netlifyJson({ ok: false, error: 'تعذر التحقق من كلمة المرور' }, 500);
  } finally {
    metric('seat_plan.auth.requests', 1, { outcome });
    metric('seat_plan.auth.duration_ms', performance.now() - startedAt, { outcome });
  }
}
