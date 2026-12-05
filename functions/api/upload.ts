import {
  Env,
  SEAT_PLAN_KV_KEY,
  cleanText,
  collapseSpaces,
  jsonResponse,
  verifyAdminPassword,
} from '../../shared/cfHelpers';
import { SeatPlanRow, StoredSeatPlan, UploadResponse } from '../../shared/types';

function normalizeSeatStatus(rawStatus: string, seat: string): string {
  const lower = rawStatus.toLowerCase();
  if (lower === 'no issue') return 'No issue';
  if (lower === 'overlap') return 'Overlap';
  if (lower === 'zero seat') return 'Zero Seat';
  if (!rawStatus && (seat === '0' || seat === '')) return 'Zero Seat';
  return rawStatus || 'No issue';
}

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const auth = await verifyAdminPassword(request, env);
  if (!auth.ok) {
    return jsonResponse({ ok: false, error: auth.error } satisfies UploadResponse, auth.status);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonResponse(
      { ok: false, error: 'صيغة JSON المرسلة غير صالحة' } satisfies UploadResponse,
      400
    );
  }

  if (!body || typeof body !== 'object') {
    return jsonResponse(
      { ok: false, error: 'البيانات المرسلة يجب أن تكون كائن JSON صالح' } satisfies UploadResponse,
      400
    );
  }

  const payloadObj = body as { date?: unknown; rows?: unknown };
  const date = cleanText(payloadObj.date);
  if (!date) {
    return jsonResponse(
      { ok: false, error: 'حقل التاريخ (date) مطلوب' } satisfies UploadResponse,
      400
    );
  }

  if (!Array.isArray(payloadObj.rows) || payloadObj.rows.length === 0) {
    return jsonResponse(
      { ok: false, error: 'قائمة الصفوف (rows) مطلوبة ولا يمكن أن تكون فارغة' } satisfies UploadResponse,
      400
    );
  }

  if (payloadObj.rows.length > 50000) {
    return jsonResponse(
      { ok: false, error: 'عدد الصفوف يتجاوز الحد الأقصى المسموح به (50,000)' } satisfies UploadResponse,
      400
    );
  }

  const cleanRows: SeatPlanRow[] = [];
  for (let i = 0; i < payloadObj.rows.length; i++) {
    const raw = payloadObj.rows[i];
    if (!raw || typeof raw !== 'object') {
      return jsonResponse(
        { ok: false, error: `الصف رقم ${i + 1} غير صالح` } satisfies UploadResponse,
        400
      );
    }

    const r = raw as Record<string, unknown>;
    const cisco = cleanText(r.cisco);
    const agentName = collapseSpaces(cleanText(r.agentName));

    if (!cisco || !agentName) {
      return jsonResponse(
        {
          ok: false,
          error: `الصف رقم ${i + 1} يفتقد رقم Cisco أو اسم الموظف`,
        } satisfies UploadResponse,
        400
      );
    }

    const seat = cleanText(r.seat);
    const rawStatus = collapseSpaces(cleanText(r.seatStatus));

    cleanRows.push({
      date: cleanText(r.date) || date,
      cisco,
      agentName,
      teamLeader: collapseSpaces(cleanText(r.teamLeader)),
      loginLocation: collapseSpaces(cleanText(r.loginLocation)),
      loginArea: collapseSpaces(cleanText(r.loginArea)),
      shift: collapseSpaces(cleanText(r.shift)),
      seat,
      seatStatus: normalizeSeatStatus(rawStatus, seat),
    });
  }

  const updatedAt = new Date().toISOString();
  const stored: StoredSeatPlan = {
    date,
    updatedAt,
    rows: cleanRows,
  };

  await env.SEAT_PLAN_KV.put(SEAT_PLAN_KV_KEY, JSON.stringify(stored));

  return jsonResponse(
    {
      ok: true,
      count: cleanRows.length,
      date,
      updatedAt,
    } satisfies UploadResponse,
    200
  );
};
