export interface Env {
  SEAT_PLAN_KV: KVNamespace;
  ADMIN_PASSWORD?: string;
}

export const SEAT_PLAN_KV_KEY = 'current_seat_plan';

export function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store, no-cache, must-revalidate',
      'X-Robots-Tag': 'noindex, nofollow',
    },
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

async function sha256Bytes(input: string): Promise<Uint8Array> {
  const encoded = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest('SHA-256', encoded);
  return new Uint8Array(digest);
}

export async function timingSafeEqualStrings(a: string, b: string): Promise<boolean> {
  const [hashA, hashB] = await Promise.all([sha256Bytes(a), sha256Bytes(b)]);
  let diff = 0;
  for (let i = 0; i < hashA.length; i++) {
    diff |= hashA[i] ^ hashB[i];
  }
  return diff === 0;
}

export async function verifyAdminPassword(
  request: Request,
  env: Env
): Promise<{ ok: true } | { ok: false; status: number; error: string }> {
  const expected = env.ADMIN_PASSWORD;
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

  const matches = await timingSafeEqualStrings(provided, expected);
  if (!matches) {
    return {
      ok: false,
      status: 401,
      error: 'كلمة مرور الإدارة غير صحيحة',
    };
  }

  return { ok: true };
}
