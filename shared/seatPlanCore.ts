import type { SearchResponse, SeatPlanRow, StoredSeatPlan, UploadResponse } from './types';

export const SEAT_PLAN_BLOB_KEY = 'current_seat_plan';

export const NO_STORE_HEADERS: HeadersInit = {
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'no-store, no-cache, must-revalidate',
  'X-Robots-Tag': 'noindex, nofollow',
};

export function netlifyJson(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: NO_STORE_HEADERS,
  });
}

export function cleanText(value: unknown): string {
  if (value === null || value === undefined) return '';
  return String(value)
    .replace(/\u00A0/g, ' ')
    .trim();
}

export function collapseSpaces(value: string): string {
  return value.replace(/\s+/g, ' ').trim();
}

export function normalizeSeatStatus(rawStatus: string, seat: string): string {
  const lower = rawStatus.toLowerCase();
  if (lower === 'no issue') return 'No issue';
  if (lower === 'overlap') return 'Overlap';
  if (lower === 'zero seat') return 'Zero Seat';
  if (!rawStatus && (seat === '0' || seat === '')) return 'Zero Seat';
  return rawStatus || 'No issue';
}

async function sha256Bytes(input: string): Promise<Uint8Array> {
  const encoded = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest('SHA-256', encoded);
  return new Uint8Array(digest);
}

export async function verifyPasswordHeader(
  request: Request,
  expected: string | undefined
): Promise<{ ok: true } | { ok: false; status: number; error: string }> {
  if (!expected) {
    return {
      ok: false,
      status: 500,
      error: 'متغير ADMIN_PASSWORD غير مضبوط على الخادم',
    };
  }

  const provided = request.headers.get('x-admin-password') ?? '';
  if (!provided) {
    return {
      ok: false,
      status: 401,
      error: 'يرجى إدخال كلمة مرور الإدارة',
    };
  }

  const [hashA, hashB] = await Promise.all([sha256Bytes(provided), sha256Bytes(expected)]);
  let diff = 0;
  for (let i = 0; i < hashA.length; i++) {
    diff |= hashA[i] ^ hashB[i];
  }
  if (diff !== 0) {
    return {
      ok: false,
      status: 401,
      error: 'كلمة مرور الإدارة غير صحيحة',
    };
  }

  return { ok: true };
}

export function searchSeatPlan(
  rawQuery: string,
  plan: StoredSeatPlan | null
): { status: number; body: SearchResponse } {
  const query = collapseSpaces(cleanText(rawQuery));

  if (!query) {
    return {
      status: 400,
      body: {
        query: '',
        date: null,
        updatedAt: null,
        count: 0,
        results: [],
        error: 'يرجى إدخال رقم Cisco أو اسم الموظف',
        code: 'EMPTY_QUERY',
      },
    };
  }

  const isNumeric = /^\d+$/.test(query);
  const alnumCount = query.replace(/[^\p{L}\p{N}]/gu, '').length;

  if (!isNumeric && (query.length < 3 || alnumCount < 3)) {
    return {
      status: 400,
      body: {
        query,
        date: null,
        updatedAt: null,
        count: 0,
        results: [],
        error: 'للبحث بالاسم يرجى إدخال 3 أحرف على الأقل',
        code: 'QUERY_TOO_SHORT',
      },
    };
  }

  if (!plan || !Array.isArray(plan.rows) || plan.rows.length === 0) {
    return {
      status: 200,
      body: {
        query,
        date: plan?.date ?? null,
        updatedAt: plan?.updatedAt ?? null,
        count: 0,
        results: [],
        noPlan: true,
      },
    };
  }

  const qLower = query.toLowerCase();
  const exactCiscoMatches: SeatPlanRow[] = [];
  const exactMatchedIndices = new Set<number>();

  plan.rows.forEach((row, idx) => {
    const cisco = cleanText(row.cisco).toLowerCase();
    if (cisco && cisco === qLower) {
      exactCiscoMatches.push({
        date: cleanText(row.date),
        cisco: cleanText(row.cisco),
        agentName: collapseSpaces(cleanText(row.agentName)),
        teamLeader: collapseSpaces(cleanText(row.teamLeader)),
        loginLocation: collapseSpaces(cleanText(row.loginLocation)),
        loginArea: collapseSpaces(cleanText(row.loginArea)),
        shift: collapseSpaces(cleanText(row.shift)),
        seat: cleanText(row.seat),
        seatStatus: cleanText(row.seatStatus),
      });
      exactMatchedIndices.add(idx);
    }
  });

  const nameMatches: SeatPlanRow[] = [];
  if (query.length >= 3 && alnumCount >= 3) {
    plan.rows.forEach((row, idx) => {
      if (exactMatchedIndices.has(idx)) return;
      const normalizedName = collapseSpaces(cleanText(row.agentName)).toLowerCase();
      if (normalizedName.includes(qLower)) {
        nameMatches.push({
          date: cleanText(row.date),
          cisco: cleanText(row.cisco),
          agentName: collapseSpaces(cleanText(row.agentName)),
          teamLeader: collapseSpaces(cleanText(row.teamLeader)),
          loginLocation: collapseSpaces(cleanText(row.loginLocation)),
          loginArea: collapseSpaces(cleanText(row.loginArea)),
          shift: collapseSpaces(cleanText(row.shift)),
          seat: cleanText(row.seat),
          seatStatus: cleanText(row.seatStatus),
        });
      }
    });
  }

  const results = [...exactCiscoMatches, ...nameMatches];
  const ciscoCounts = new Map<string, number>();
  for (const r of results) {
    const key = r.cisco.toLowerCase();
    ciscoCounts.set(key, (ciscoCounts.get(key) ?? 0) + 1);
  }
  const hasDuplicateCisco = Array.from(ciscoCounts.values()).some((c) => c > 1);

  return {
    status: 200,
    body: {
      query,
      date: plan.date ?? null,
      updatedAt: plan.updatedAt ?? null,
      count: results.length,
      results,
      hasDuplicateCisco,
    },
  };
}

export function validateUploadBody(
  body: unknown
): { ok: true; plan: StoredSeatPlan } | { ok: false; status: number; error: string } {
  if (!body || typeof body !== 'object') {
    return { ok: false, status: 400, error: 'البيانات المرسلة يجب أن تكون كائن JSON صالح' };
  }

  const payloadObj = body as { date?: unknown; rows?: unknown };
  const date = cleanText(payloadObj.date);
  if (!date) {
    return { ok: false, status: 400, error: 'حقل التاريخ (date) مطلوب' };
  }

  if (!Array.isArray(payloadObj.rows) || payloadObj.rows.length === 0) {
    return { ok: false, status: 400, error: 'قائمة الصفوف (rows) مطلوبة ولا يمكن أن تكون فارغة' };
  }

  if (payloadObj.rows.length > 50000) {
    return {
      ok: false,
      status: 400,
      error: 'عدد الصفوف يتجاوز الحد الأقصى المسموح به (50,000)',
    };
  }

  const cleanRows: SeatPlanRow[] = [];
  for (let i = 0; i < payloadObj.rows.length; i++) {
    const raw = payloadObj.rows[i];
    if (!raw || typeof raw !== 'object') {
      return { ok: false, status: 400, error: `الصف رقم ${i + 1} غير صالح` };
    }

    const r = raw as Record<string, unknown>;
    const cisco = cleanText(r.cisco);
    const agentName = collapseSpaces(cleanText(r.agentName));
    if (!cisco || !agentName) {
      return {
        ok: false,
        status: 400,
        error: `الصف رقم ${i + 1} يفتقد رقم Cisco أو اسم الموظف`,
      };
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

  return {
    ok: true,
    plan: {
      date,
      updatedAt: new Date().toISOString(),
      rows: cleanRows,
    },
  };
}

export type { UploadResponse };
