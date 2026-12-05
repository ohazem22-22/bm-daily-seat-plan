import { metric } from '@vercel/functions';
import { netlifyJson, validateUploadBody, verifyPasswordHeader } from '../shared/seatPlanCore';
import type { UploadResponse } from '../shared/types';
import { writeVercelSeatPlan } from '../shared/vercelBlobStore';

export async function POST(request: Request) {
  const startedAt = performance.now();
  let outcome = 'success';

  try {
    const auth = await verifyPasswordHeader(request, process.env.ADMIN_PASSWORD);
    if (!auth.ok) {
      outcome = auth.status === 401 ? 'unauthorized' : 'error';
      return netlifyJson({ ok: false, error: auth.error } satisfies UploadResponse, auth.status);
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      outcome = 'bad_request';
      return netlifyJson(
        { ok: false, error: 'صيغة JSON المرسلة غير صالحة' } satisfies UploadResponse,
        400
      );
    }

    const validated = validateUploadBody(body);
    if (!validated.ok) {
      outcome = 'bad_request';
      return netlifyJson(
        { ok: false, error: validated.error } satisfies UploadResponse,
        validated.status
      );
    }

    await writeVercelSeatPlan(validated.plan);

    return netlifyJson(
      {
        ok: true,
        count: validated.plan.rows.length,
        date: validated.plan.date,
        updatedAt: validated.plan.updatedAt,
      } satisfies UploadResponse,
      200
    );
  } catch (err) {
    outcome = 'error';
    console.error('Vercel /api/upload error:', err);
    return netlifyJson(
      { ok: false, error: 'حدث خطأ أثناء حفظ البيانات' } satisfies UploadResponse,
      500
    );
  } finally {
    metric('seat_plan.upload.requests', 1, { outcome });
    metric('seat_plan.upload.duration_ms', performance.now() - startedAt, { outcome });
  }
}
