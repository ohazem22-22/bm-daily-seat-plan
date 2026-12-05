export type HallId = 'october' | 'wesal1';

export type ChairOrientation = 'top' | 'bottom' | 'left' | 'right';

export interface FloorplanSeat {
  code: string;
  x: number;
  y: number;
  orientation: ChairOrientation;
}

export interface DeskRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface HallFloorplan {
  id: HallId;
  titleAr: string;
  titleEn: string;
  viewBoxWidth: number;
  viewBoxHeight: number;
  deskRects: DeskRect[];
  seats: FloorplanSeat[];
  entranceLabel?: { x: number; y: number; text: string };
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function normalizeSeatCode(rawSeat: string | undefined | null): string {
  const cleaned = (rawSeat ?? '').trim().toUpperCase();
  const match = /^([A-Z]+)-?(\d+)$/.exec(cleaned);
  if (!match) return cleaned;
  const prefix = match[1];
  const num = Number(match[2]);
  return `${prefix}-${pad2(num)}`;
}

export function resolveHallForRow(loginLocation: string, seat: string): HallId | null {
  const loc = (loginLocation ?? '').trim().toLowerCase();
  const normSeat = normalizeSeatCode(seat);

  if (loc.includes('october') || normSeat.startsWith('O-')) return 'october';
  if (loc.includes('wesal') || normSeat.startsWith('W-')) return 'wesal1';
  return null;
}

/**
 * October Hall (O-01 to O-26) — Inverted-U (Π) desk shape.
 * Numbering starts at Top-Right (O-01) and flows clockwise around the perimeter.
 * Coordinates inside a 640x430 SVG canvas.
 */
function buildOctoberFloorplan(): HallFloorplan {
  // Inverted-U desk geometry:
  // Top horizontal bar: x=140..500 (w=360), y=86..134 (h=48)
  // Left vertical leg:  x=140..192 (w=52),  y=86..336 (h=250)
  // Right vertical leg: x=448..500 (w=52),  y=86..336 (h=250)
  // Inner bay width:    x=192..448 (256px wide!), y=134..336 (202px tall!)
  const deskRects: DeskRect[] = [
    { x: 140, y: 86, w: 360, h: 48 },
    { x: 140, y: 86, w: 52, h: 250 },
    { x: 448, y: 86, w: 52, h: 250 },
  ];

  const seats: FloorplanSeat[] = [];
  let idx = 1;
  const addSeat = (x: number, y: number, orientation: ChairOrientation) => {
    seats.push({ code: `O-${pad2(idx++)}`, x, y, orientation });
  };

  // 1. Right outer arm (top -> bottom): 5 seats (O-01 .. O-05)
  const rightOuterYs = [110, 160, 210, 260, 310];
  for (const y of rightOuterYs) addSeat(530, y, 'right');

  // 2. Right bottom tip: 1 seat (O-06)
  addSeat(474, 364, 'bottom');

  // 3. Right inner bay (bottom -> top): 4 seats (O-07 .. O-10)
  const innerYsAsc = [312, 260, 208, 158];
  for (const y of innerYsAsc) addSeat(418, y, 'left');

  // 4. Left inner bay (top -> bottom): 4 seats (O-11 .. O-14)
  const innerYsDesc = [158, 208, 260, 312];
  for (const y of innerYsDesc) addSeat(222, y, 'right');

  // 5. Left bottom tip: 1 seat (O-15)
  addSeat(166, 364, 'bottom');

  // 6. Left outer arm (bottom -> up): 5 seats (O-16 .. O-20)
  const leftOuterYs = [310, 260, 210, 160, 110];
  for (const y of leftOuterYs) addSeat(110, y, 'left');

  // 7. Top outer edge (left -> right): 6 seats (O-21 .. O-26)
  const topXs = [170, 230, 290, 350, 410, 470];
  for (const x of topXs) addSeat(x, 56, 'top');

  return {
    id: 'october',
    titleAr: 'صالة أكتوبر',
    titleEn: 'October',
    viewBoxWidth: 640,
    viewBoxHeight: 438,
    deskRects,
    seats,
    entranceLabel: { x: 320, y: 420, text: 'مدخل الصالة' },
  };
}

/**
 * Wesal 1 Hall (W-01 to W-41) — Inverted-M (3-prong) desk shape.
 * Numbering starts at Top-Right (W-01) and flows clockwise around the perimeter.
 * Coordinates inside a 760x460 SVG canvas.
 */
function buildWesalFloorplan(): HallFloorplan {
  // Inverted-M desk geometry:
  // Top horizontal bar: x=90..670 (w=580), y=88..134 (h=46)
  // Left leg:           x=90..138 (w=48),  y=88..372 (h=284)
  // Middle leg:         x=356..404 (w=48), y=88..372 (h=284)
  // Right leg:          x=622..670 (w=48), y=88..372 (h=284)
  // Each inner bay: 218px wide (plenty of room for left + right inner chairs!)
  const deskRects: DeskRect[] = [
    { x: 90, y: 88, w: 580, h: 46 },
    { x: 90, y: 88, w: 48, h: 284 },
    { x: 356, y: 88, w: 48, h: 284 },
    { x: 622, y: 88, w: 48, h: 284 },
  ];

  const seats: FloorplanSeat[] = [];
  let idx = 1;
  const addSeat = (x: number, y: number, orientation: ChairOrientation) => {
    seats.push({ code: `W-${pad2(idx++)}`, x, y, orientation });
  };

  // 1. Right outer arm (top -> bottom): 6 seats (W-01 .. W-06)
  const outerYsDesc = [108, 156, 204, 252, 300, 348];
  for (const y of outerYsDesc) addSeat(700, y, 'right');

  // 2. Right leg bottom tip: 1 seat (W-07)
  addSeat(646, 398, 'bottom');

  // 3. Right bay, right inner side (bottom -> top): 4 seats (W-08 .. W-11)
  const innerYsAsc = [342, 286, 230, 174];
  for (const y of innerYsAsc) addSeat(592, y, 'left');

  // 4. Right bay, left inner side / middle leg right (top -> bottom): 4 seats (W-12 .. W-15)
  const innerYsDesc = [174, 230, 286, 342];
  for (const y of innerYsDesc) addSeat(434, y, 'right');

  // 5. Middle leg bottom tip: 1 seat (W-16)
  addSeat(380, 398, 'bottom');

  // 6. Left bay, right inner side / middle leg left (bottom -> top): 4 seats (W-17 .. W-20)
  for (const y of innerYsAsc) addSeat(326, y, 'left');

  // 7. Left bay, left inner side (top -> bottom): 4 seats (W-21 .. W-24)
  for (const y of innerYsDesc) addSeat(168, y, 'right');

  // 8. Left leg bottom tip: 1 seat (W-25)
  addSeat(114, 398, 'bottom');

  // 9. Left outer arm (bottom -> up): 6 seats (W-26 .. W-31)
  const outerYsAsc = [348, 300, 252, 204, 156, 108];
  for (const y of outerYsAsc) addSeat(60, y, 'left');

  // 10. Top outer edge (left -> right): 10 seats (W-32 .. W-41)
  const topXs = [115, 174, 233, 292, 351, 410, 469, 528, 587, 646];
  for (const x of topXs) addSeat(x, 58, 'top');

  return {
    id: 'wesal1',
    titleAr: 'صالة وصال 1',
    titleEn: 'Wesal 1',
    viewBoxWidth: 760,
    viewBoxHeight: 472,
    deskRects,
    seats,
    entranceLabel: { x: 380, y: 454, text: 'مدخل الصالة' },
  };
}

export const FLOORPLANS: Record<HallId, HallFloorplan> = {
  october: buildOctoberFloorplan(),
  wesal1: buildWesalFloorplan(),
};
