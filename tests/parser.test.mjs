import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import * as XLSX from 'xlsx';

import { parseSeatPlanBuffer, parseSeatPlanWorkbook } from '../src/utils/seatPlanParser.ts';

test('parses sample 2026-11-25 CSV accurately including duplicates, overlap, and zero seat', () => {
  const sampleCsvPath =
    'C:\\Users\\ohaze\\.gemini\\antigravity\\brain\\c384a1e6-2afc-4adf-b2f3-2627f54f3f06\\scratch\\sample_seat_plan.csv';
  const buf = fs.readFileSync(sampleCsvPath);
  const arrayBuf = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);

  const result = parseSeatPlanBuffer(arrayBuf, 'sample_seat_plan.csv');

  assert.equal(result.date, '2026-11-25');
  assert.equal(result.shiftColumnHeader, '2026-11-25');
  assert.equal(result.totalAgents, 108);
  assert.equal(result.noIssueCount, 66);
  assert.equal(result.overlapCount, 40);
  assert.equal(result.zeroSeatCount, 2);

  // Verify duplicate Cisco numbers (6894 and 7846) are preserved without deduplication
  assert.equal(result.duplicateCiscos.length, 2);
  const dupIds = result.duplicateCiscos.map((d) => d.cisco).sort();
  assert.deepEqual(dupIds, ['6894', '7846']);

  const cisco6894Rows = result.rows.filter((r) => r.cisco === '6894');
  assert.equal(cisco6894Rows.length, 2);
  assert.equal(cisco6894Rows[0].seat, 'O-15');
  assert.equal(cisco6894Rows[1].seat, 'W-39');

  const cisco7846Rows = result.rows.filter((r) => r.cisco === '7846');
  assert.equal(cisco7846Rows.length, 2);
  assert.equal(cisco7846Rows[0].seat, 'W-15');
  assert.equal(cisco7846Rows[1].seat, 'W-36');

  // Verify Zero Seat rows
  const zeroRows = result.rows.filter((r) => r.seatStatus === 'Zero Seat');
  assert.equal(zeroRows.length, 2);
  assert.deepEqual(
    zeroRows.map((r) => r.cisco).sort(),
    ['8159', '8189']
  );
});

test('handles XLSX workbook with dynamic 26-Nov header, Excel date cell, empty rows, empty Login Area, and whitespace trimming', () => {
  const wb = XLSX.utils.book_new();
  const sheetData = [
    [
      'Date',
      'Cisco log',
      'Agent Name',
      'Team Leader',
      'Login Location',
      'Login Area',
      '26-Nov',
      'Seat',
      'Seat Status',
    ],
    [
      ' 26-Nov ',
      6983,
      '  Abdul   Rahman  ',
      ' Mohamed Adel ',
      ' October ',
      '   ', // empty Login Area
      ' 09:00 - 17:00 ',
      ' O-01 ',
      ' No issue ',
    ],
    ['', '', '', '', '', '', '', '', ''], // completely empty row
    [
      '26-Nov',
      '6983', // duplicate Cisco as string
      'Sara Ali',
      'Dina Mohamed',
      'Wesal 1',
      'Zone B',
      '17:00 - 01:00',
      0,
      'Zero Seat',
    ],
  ];

  const ws = XLSX.utils.aoa_to_sheet(sheetData);
  XLSX.utils.book_append_sheet(wb, ws, 'SeatPlan');

  const xlsxBuf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
  const arrayBuf = xlsxBuf.buffer.slice(xlsxBuf.byteOffset, xlsxBuf.byteOffset + xlsxBuf.byteLength);

  const result = parseSeatPlanBuffer(arrayBuf, 'daily-plan.xlsx');

  assert.equal(result.date, '26-Nov');
  assert.equal(result.shiftColumnHeader, '26-Nov');
  assert.equal(result.totalAgents, 2);
  assert.equal(result.emptyLoginAreaCount, 1);
  assert.equal(result.zeroSeatCount, 1);
  assert.equal(result.noIssueCount, 1);
  assert.equal(result.duplicateCiscos.length, 1);
  assert.equal(result.duplicateCiscos[0].cisco, '6983');

  assert.equal(result.rows[0].cisco, '6983');
  assert.equal(typeof result.rows[0].cisco, 'string');
  assert.equal(result.rows[0].agentName, 'Abdul Rahman');
  assert.equal(result.rows[0].loginLocation, 'October');
  assert.equal(result.rows[0].loginArea, '');
  assert.equal(result.rows[0].shift, '09:00 - 17:00');
  assert.equal(result.rows[0].seat, 'O-01');
  assert.equal(result.rows[1].seat, '0');
});

test('handles XLSX workbook when Date and Shift Header cells are formatted Excel date serials', () => {
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.aoa_to_sheet([
    [
      'Date',
      'Cisco log',
      'Agent Name',
      'Team Leader',
      'Login Location',
      'Login Area',
      '25-Nov',
      'Seat',
      'Seat Status',
    ],
    [
      '25-Nov',
      1234,
      'Omar Hassan',
      'Mostafa Ghanem',
      'Wesal 1',
      'Wesal 1',
      '17:00 - 01:00',
      'W-10',
      'Overlap',
    ],
  ]);

  // Simulate Excel storing G1 and A2 as numeric Excel date serials formatted as d-mmm (written to binary XLSX & read back)
  ws['G1'] = { t: 'n', v: 46351, z: 'd-mmm' };
  ws['A2'] = { t: 'n', v: 46351, z: 'd-mmm' };
  XLSX.utils.book_append_sheet(wb, ws, 'Sheet1');

  const xlsxBuf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
  const arrayBuf = xlsxBuf.buffer.slice(xlsxBuf.byteOffset, xlsxBuf.byteOffset + xlsxBuf.byteLength);
  const result = parseSeatPlanBuffer(arrayBuf, 'excel-dates.xlsx');
  assert.ok(result.date.length > 0 && !/^\d+$/.test(result.date), `Expected formatted date, got ${result.date}`);
  assert.equal(result.shiftColumnHeader, result.date);
  assert.equal(result.overlapCount, 1);
  assert.equal(result.rows[0].cisco, '1234');
});
