import * as XLSX from 'xlsx';
import type { SeatPlanRow } from '../../shared/types';

export interface DuplicateCiscoInfo {
  cisco: string;
  count: number;
  agents: string[];
}

export interface LocationAreaBreakdown {
  loginLocation: string;
  loginArea: string;
  total: number;
  noIssue: number;
  overlap: number;
  zeroSeat: number;
}

export interface ParsedSeatPlanResult {
  date: string;
  shiftColumnHeader: string;
  rows: SeatPlanRow[];
  totalAgents: number;
  noIssueCount: number;
  overlapCount: number;
  zeroSeatCount: number;
  duplicateCiscos: DuplicateCiscoInfo[];
  duplicateCiscoRowsCount: number;
  locationAreaBreakdown: LocationAreaBreakdown[];
  emptyLoginAreaCount: number;
}

type FixedFieldKey =
  | 'date'
  | 'cisco'
  | 'agentName'
  | 'teamLeader'
  | 'loginLocation'
  | 'loginArea'
  | 'seat'
  | 'seatStatus';

const FIXED_HEADER_MAP: Record<string, FixedFieldKey> = {
  date: 'date',
  'cisco log': 'cisco',
  cisco: 'cisco',
  'cisco id': 'cisco',
  'agent name': 'agentName',
  'team leader': 'teamLeader',
  'login location': 'loginLocation',
  'login area': 'loginArea',
  seat: 'seat',
  'seat status': 'seatStatus',
};

function cleanCellString(value: unknown): string {
  if (value === null || value === undefined) return '';
  return String(value)
    .replace(/\u00A0/g, ' ')
    .trim();
}

function collapseSpaces(value: string): string {
  return value.replace(/\s+/g, ' ').trim();
}

function normalizeHeader(header: string): string {
  return collapseSpaces(cleanCellString(header)).toLowerCase();
}

function formatJsDate(d: Date): string {
  const yyyy = d.getUTCFullYear();
  const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(d.getUTCDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

function normalizeSeatStatus(rawStatus: string, seat: string): string {
  const cleaned = collapseSpaces(rawStatus);
  const lower = cleaned.toLowerCase();
  if (lower === 'no issue') return 'No issue';
  if (lower === 'overlap') return 'Overlap';
  if (lower === 'zero seat') return 'Zero Seat';
  if (!cleaned && (seat === '0' || seat === '')) return 'Zero Seat';
  return cleaned || 'No issue';
}

function getSsf() {
  const mod = XLSX as unknown as {
    SSF?: typeof XLSX.SSF;
    default?: { SSF?: typeof XLSX.SSF };
  };
  return mod.SSF ?? mod.default?.SSF;
}

function readCellDisplayValue(cell: XLSX.CellObject | undefined): string {
  if (!cell) return '';

  if (cell.t === 'd' && cell.v instanceof Date) {
    return cleanCellString(cell.w || formatJsDate(cell.v));
  }

  if (cell.t === 'n' && typeof cell.v === 'number') {
    const fmt = typeof cell.z === 'string' ? cell.z : '';
    const ssf = getSsf();
    const isDateCell = Boolean(fmt && ssf?.is_date?.(fmt));
    if (isDateCell) {
      return cleanCellString(cell.w ?? XLSX.utils.format_cell(cell));
    }
    if (cell.w && /[-/a-zA-Z]/.test(cell.w)) {
      return cleanCellString(cell.w);
    }
    if (Number.isInteger(cell.v)) {
      return String(cell.v);
    }
    return cleanCellString(cell.w ?? String(cell.v));
  }

  return cleanCellString(cell.w ?? cell.v ?? '');
}

function extractSheetMatrix(sheet: XLSX.WorkSheet): string[][] {
  const ref = sheet['!ref'];
  if (!ref) return [];

  const range = XLSX.utils.decode_range(ref);
  const matrix: string[][] = [];

  for (let r = range.s.r; r <= range.e.r; r++) {
    const row: string[] = [];
    for (let c = range.s.c; c <= range.e.c; c++) {
      const addr = XLSX.utils.encode_cell({ r, c });
      const cell = sheet[addr] as XLSX.CellObject | undefined;
      row.push(readCellDisplayValue(cell));
    }
    matrix.push(row);
  }

  return matrix;
}

export function parseSeatPlanWorkbook(workbook: XLSX.WorkBook): ParsedSeatPlanResult {
  const firstSheetName = workbook.SheetNames[0];
  if (!firstSheetName) {
    throw new Error('الملف لا يحتوي على أي أوراق عمل (Sheets)');
  }

  const sheet = workbook.Sheets[firstSheetName];
  const matrix = extractSheetMatrix(sheet);

  // Locate first non-empty row as header row
  const headerRowIndex = matrix.findIndex((row) => row.some((cell) => cell !== ''));
  if (headerRowIndex === -1) {
    throw new Error('الملف فارغ ولا يحتوي على بيانات');
  }

  const rawHeaders = matrix[headerRowIndex];
  const fixedIndices: Partial<Record<FixedFieldKey, number>> = {};
  const matchedIndices = new Set<number>();

  rawHeaders.forEach((header, idx) => {
    const key = FIXED_HEADER_MAP[normalizeHeader(header)];
    if (key && fixedIndices[key] === undefined) {
      fixedIndices[key] = idx;
      matchedIndices.add(idx);
    }
  });

  // Detect dynamic shift column:
  // Prefer column index 6 (7th column) if it isn't matched to one of the 8 fixed headers,
  // otherwise find the column header that doesn't match the other 8 fixed headers.
  let shiftColIndex: number | undefined;
  const nonEmptyHeaderIndices = rawHeaders
    .map((h, idx) => ({ h, idx }))
    .filter(({ h }) => h !== '')
    .map(({ idx }) => idx);

  if (
    rawHeaders.length > 6 &&
    !matchedIndices.has(6)
  ) {
    shiftColIndex = 6;
  } else {
    const unmatchedHeaderIdx = nonEmptyHeaderIndices.find((idx) => !matchedIndices.has(idx));
    if (unmatchedHeaderIdx !== undefined) {
      shiftColIndex = unmatchedHeaderIdx;
    } else if (rawHeaders.length >= 9) {
      shiftColIndex = 6;
    }
  }

  // Fallback to exact 9-column positional layout if headers were completely custom
  const hasCoreHeaders =
    fixedIndices.cisco !== undefined &&
    fixedIndices.agentName !== undefined &&
    fixedIndices.seat !== undefined;

  if (!hasCoreHeaders) {
    if (rawHeaders.length < 9) {
      throw new Error(
        'بنية الأعمدة غير مطابقة. يجب أن يحتوي الملف على 9 أعمدة بالترتيب: Date, Cisco log, Agent Name, Team Leader, Login Location, Login Area, Shift Date, Seat, Seat Status'
      );
    }
    fixedIndices.date = 0;
    fixedIndices.cisco = 1;
    fixedIndices.agentName = 2;
    fixedIndices.teamLeader = 3;
    fixedIndices.loginLocation = 4;
    fixedIndices.loginArea = 5;
    shiftColIndex = 6;
    fixedIndices.seat = 7;
    fixedIndices.seatStatus = 8;
  }

  const dateIdx = fixedIndices.date ?? 0;
  const ciscoIdx = fixedIndices.cisco!;
  const agentNameIdx = fixedIndices.agentName!;
  const teamLeaderIdx = fixedIndices.teamLeader ?? 3;
  const loginLocationIdx = fixedIndices.loginLocation ?? 4;
  const loginAreaIdx = fixedIndices.loginArea ?? 5;
  const seatIdx = fixedIndices.seat!;
  const seatStatusIdx = fixedIndices.seatStatus ?? 8;
  const resolvedShiftIdx = shiftColIndex ?? 6;

  const shiftColumnHeader = cleanCellString(rawHeaders[resolvedShiftIdx]) || 'Shift';

  const rows: SeatPlanRow[] = [];

  for (let i = headerRowIndex + 1; i < matrix.length; i++) {
    const rawRow = matrix[i];
    // Ignore completely empty rows
    if (rawRow.every((cell) => cleanCellString(cell) === '')) {
      continue;
    }

    const cisco = cleanCellString(rawRow[ciscoIdx]);
    const agentName = collapseSpaces(cleanCellString(rawRow[agentNameIdx]));
    const dateVal = cleanCellString(rawRow[dateIdx]);
    const teamLeader = collapseSpaces(cleanCellString(rawRow[teamLeaderIdx]));
    const loginLocation = collapseSpaces(cleanCellString(rawRow[loginLocationIdx]));
    const loginArea = collapseSpaces(cleanCellString(rawRow[loginAreaIdx]));
    const shift = collapseSpaces(cleanCellString(rawRow[resolvedShiftIdx]));
    const seat = cleanCellString(rawRow[seatIdx]);
    const rawSeatStatus = cleanCellString(rawRow[seatStatusIdx]);

    if (!cisco && !agentName) {
      continue;
    }

    if (!cisco || !agentName) {
      throw new Error(`الصف رقم ${i + 1} غير مكتمل: تأكد من وجود Cisco log و Agent Name`);
    }

    rows.push({
      date: dateVal || shiftColumnHeader,
      cisco,
      agentName,
      teamLeader,
      loginLocation,
      loginArea,
      shift,
      seat,
      seatStatus: normalizeSeatStatus(rawSeatStatus, seat),
    });
  }

  if (rows.length === 0) {
    throw new Error('لم يتم العثور على أي صفوف موظفين صالحة في الملف');
  }

  const detectedDate = rows.find((r) => r.date)?.date || shiftColumnHeader;

  let noIssueCount = 0;
  let overlapCount = 0;
  let zeroSeatCount = 0;
  let emptyLoginAreaCount = 0;

  const ciscoMap = new Map<string, { cisco: string; agents: string[] }>();
  const locAreaMap = new Map<string, LocationAreaBreakdown>();

  for (const row of rows) {
    const statusLower = row.seatStatus.toLowerCase();
    const isZeroSeat = statusLower === 'zero seat' || row.seat === '0' || row.seat === '';
    const isOverlap = statusLower === 'overlap';
    const isNoIssue = statusLower === 'no issue' && !isZeroSeat;

    if (isZeroSeat) {
      zeroSeatCount++;
    } else if (isOverlap) {
      overlapCount++;
    } else if (isNoIssue) {
      noIssueCount++;
    }

    if (!row.loginArea) {
      emptyLoginAreaCount++;
    }

    const ciscoKey = row.cisco.toLowerCase();
    const existingCisco = ciscoMap.get(ciscoKey);
    if (existingCisco) {
      existingCisco.agents.push(row.agentName);
    } else {
      ciscoMap.set(ciscoKey, { cisco: row.cisco, agents: [row.agentName] });
    }

    const locKey = `${row.loginLocation}|||${row.loginArea}`;
    let locEntry = locAreaMap.get(locKey);
    if (!locEntry) {
      locEntry = {
        loginLocation: row.loginLocation || 'غير محدد',
        loginArea: row.loginArea,
        total: 0,
        noIssue: 0,
        overlap: 0,
        zeroSeat: 0,
      };
      locAreaMap.set(locKey, locEntry);
    }
    locEntry.total++;
    if (isZeroSeat) locEntry.zeroSeat++;
    else if (isOverlap) locEntry.overlap++;
    else locEntry.noIssue++;
  }

  const duplicateCiscos: DuplicateCiscoInfo[] = [];
  let duplicateCiscoRowsCount = 0;
  for (const entry of ciscoMap.values()) {
    if (entry.agents.length > 1) {
      duplicateCiscos.push({
        cisco: entry.cisco,
        count: entry.agents.length,
        agents: entry.agents,
      });
      duplicateCiscoRowsCount += entry.agents.length;
    }
  }

  const locationAreaBreakdown = Array.from(locAreaMap.values()).sort((a, b) => {
    if (b.total !== a.total) return b.total - a.total;
    return a.loginLocation.localeCompare(b.loginLocation);
  });

  return {
    date: detectedDate,
    shiftColumnHeader,
    rows,
    totalAgents: rows.length,
    noIssueCount,
    overlapCount,
    zeroSeatCount,
    duplicateCiscos,
    duplicateCiscoRowsCount,
    locationAreaBreakdown,
    emptyLoginAreaCount,
  };
}

export function parseSeatPlanBuffer(buffer: ArrayBuffer, fileName: string): ParsedSeatPlanResult {
  const lowerName = fileName.toLowerCase();
  if (lowerName.endsWith('.csv')) {
    const decoder = new TextDecoder('utf-8');
    const text = decoder.decode(buffer).replace(/^\uFEFF/, '');
    const workbook = XLSX.read(text, { type: 'string', raw: true });
    return parseSeatPlanWorkbook(workbook);
  }

  const workbook = XLSX.read(buffer, { type: 'array', cellDates: false, cellNF: true });
  return parseSeatPlanWorkbook(workbook);
}

export async function parseSeatPlanFile(file: File): Promise<ParsedSeatPlanResult> {
  const buffer = await file.arrayBuffer();
  return parseSeatPlanBuffer(buffer, file.name);
}
