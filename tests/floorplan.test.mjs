import assert from 'node:assert/strict';
import test from 'node:test';

import {
  FLOORPLANS,
  normalizeSeatCode,
  resolveHallForRow,
} from '../src/utils/floorplanData.ts';

test('October floorplan maps O-01 through O-26 with unique non-overlapping coordinates clockwise from top-right', () => {
  const october = FLOORPLANS.october;
  assert.equal(october.seats.length, 26);

  const codes = october.seats.map((s) => s.code);
  assert.equal(codes[0], 'O-01');
  assert.equal(codes[25], 'O-26');
  assert.equal(new Set(codes).size, 26);

  // Top-right starting seat should be in the upper-right quadrant
  assert.ok(october.seats[0].x > october.viewBoxWidth / 2);
  assert.ok(october.seats[0].y < october.viewBoxHeight / 2);

  // Verify no two seats overlap too closely (< 34px apart)
  for (let i = 0; i < october.seats.length; i++) {
    for (let j = i + 1; j < october.seats.length; j++) {
      const a = october.seats[i];
      const b = october.seats[j];
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      assert.ok(dist >= 34, `Seats ${a.code} and ${b.code} too close (${dist.toFixed(1)}px)`);
    }
  }
});

test('Wesal 1 floorplan maps W-01 through W-41 with unique non-overlapping coordinates clockwise from top-right', () => {
  const wesal = FLOORPLANS.wesal1;
  assert.equal(wesal.seats.length, 41);

  const codes = wesal.seats.map((s) => s.code);
  assert.equal(codes[0], 'W-01');
  assert.equal(codes[40], 'W-41');
  assert.equal(new Set(codes).size, 41);

  assert.ok(wesal.seats[0].x > wesal.viewBoxWidth / 2);
  assert.ok(wesal.seats[0].y < wesal.viewBoxHeight / 2);

  for (let i = 0; i < wesal.seats.length; i++) {
    for (let j = i + 1; j < wesal.seats.length; j++) {
      const a = wesal.seats[i];
      const b = wesal.seats[j];
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      assert.ok(dist >= 34, `Seats ${a.code} and ${b.code} too close (${dist.toFixed(1)}px)`);
    }
  }
});

test('normalizeSeatCode and resolveHallForRow handle padding and hall matching cleanly', () => {
  assert.equal(normalizeSeatCode('o-4'), 'O-04');
  assert.equal(normalizeSeatCode('W-15'), 'W-15');
  assert.equal(normalizeSeatCode('0'), '0');

  assert.equal(resolveHallForRow('October', 'O-01'), 'october');
  assert.equal(resolveHallForRow('Wesal 1', 'W-39'), 'wesal1');
  assert.equal(resolveHallForRow('Wesal 1', '0'), 'wesal1');
});
