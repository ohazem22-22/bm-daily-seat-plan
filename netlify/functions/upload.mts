import type { Config, Context } from '@netlify/functions';
import { getSeatPlanStore } from '../../shared/netlifyBlobsStore';
import {
  SEAT_PLAN_BLOB_KEY,
  netlifyJson,
  validateUploadBody,
  verifyPasswordHeader,
} from '../../shared/seatPlanCore';
import type { UploadResponse } from '../../shared/types';

export default async (req: Request, context: Context) => {
  const auth = await verifyPasswordHeader(req, Netlify.env.get('ADMIN_PASSWORD'));
  if (!auth.ok) {
    return netlifyJson({ ok: false, error: auth.error } satisfies UploadResponse, auth.status);
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return netlifyJson(
      { ok: false, error: 'صيغة JSON المرسلة غير صالحة' } satisfies UploadResponse,
      400
    );
  }

  const validated = validateUploadBody(body);
  if (!validated.ok) {
    return netlifyJson(
      { ok: false, error: validated.error } satisfies UploadResponse,
      validated.status
    );
  }

  const store = getSeatPlanStore(context);
  await store.setJSON(SEAT_PLAN_BLOB_KEY, validated.plan);

  return netlifyJson(
    {
      ok: true,
      count: validated.plan.rows.length,
      date: validated.plan.date,
      updatedAt: validated.plan.updatedAt,
    } satisfies UploadResponse,
    200
  );
};

export const config: Config = {
  path: '/api/upload',
  method: 'POST',
};
