import {
  Env,
  SEAT_PLAN_KV_KEY,
  cleanText,
  collapseSpaces,
  jsonResponse,
} from '../../shared/cfHelpers';
import { SearchResponse, SeatPlanRow, StoredSeatPlan } from '../../shared/types';

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const url = new URL(request.url);
  const rawQuery = url.searchParams.get('q') ?? '';
  const query = collapseSpaces(cleanText(rawQuery));

  if (!query) {
    const emptyRes: SearchResponse = {
      query: '',
      date: null,
      updatedAt: null,
      count: 0,
      results: [],
      error: 'يرجى إدخال رقم Cisco أو اسم الموظف',
      code: 'EMPTY_QUERY',
    };
    return jsonResponse(emptyRes, 400);
  }

  const isNumeric = /^\d+$/.test(query);
  const alnumCount = query.replace(/[^\p{L}\p{N}]/gu, '').length;

  if (!isNumeric && (query.length < 3 || alnumCount < 3)) {
    const shortRes: SearchResponse = {
      query,
      date: null,
      updatedAt: null,
      count: 0,
      results: [],
      error: 'للبحث بالاسم يرجى إدخال 3 أحرف على الأقل',
      code: 'QUERY_TOO_SHORT',
    };
    return jsonResponse(shortRes, 400);
  }

  const plan = await env.SEAT_PLAN_KV.get<StoredSeatPlan>(SEAT_PLAN_KV_KEY, 'json');

  if (!plan || !Array.isArray(plan.rows) || plan.rows.length === 0) {
    const noPlanRes: SearchResponse = {
      query,
      date: plan?.date ?? null,
      updatedAt: plan?.updatedAt ?? null,
      count: 0,
      results: [],
      noPlan: true,
    };
    return jsonResponse(noPlanRes, 200);
  }

  const qLower = query.toLowerCase();
  const exactCiscoMatches: SeatPlanRow[] = [];
  const exactMatchedIndices = new Set<number>();

  // 1. Exact Cisco log match (collect ALL matching rows for duplicate Cisco support)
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

  // 2. Partial case-insensitive Agent Name match (requires >= 3 characters)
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

  const response: SearchResponse = {
    query,
    date: plan.date ?? null,
    updatedAt: plan.updatedAt ?? null,
    count: results.length,
    results,
    hasDuplicateCisco,
  };

  return jsonResponse(response, 200);
};
