import { useState } from 'react';
import { Compass, MapPin, OctagonAlert } from 'lucide-react';
import { SeatPlanRow } from '../../shared/types';
import { resolveSeatStatus } from '../utils/formatters';
import {
  ChairOrientation,
  FLOORPLANS,
  FloorplanSeat,
  normalizeSeatCode,
  resolveHallForRow,
} from '../utils/floorplanData';

interface InteractiveFloorplanProps {
  row: SeatPlanRow;
}

function getBackrestStyle(orientation: ChairOrientation) {
  // Backrest faces away from the desk
  switch (orientation) {
    case 'top':
      return { x: -13, y: -18, w: 26, h: 4 };
    case 'bottom':
      return { x: -13, y: 14, w: 26, h: 4 };
    case 'left':
      return { x: -24, y: -9, w: 4, h: 18 };
    case 'right':
      return { x: 20, y: -9, w: 4, h: 18 };
  }
}

export function InteractiveFloorplan({ row }: InteractiveFloorplanProps) {
  const statusKind = resolveSeatStatus(row);
  const normalizedTarget = normalizeSeatCode(row.seat);
  const hallId = resolveHallForRow(row.loginLocation, row.seat);

  const [inspectedSeat, setInspectedSeat] = useState<string | null>(null);

  if (!hallId) {
    return (
      <div className="flex h-full flex-col items-center justify-center rounded-2xl border border-[#E2D6D4] bg-white p-6 text-center shadow-sm">
        <MapPin className="mb-2 h-7 w-7 text-bm-burgundy" />
        <p className="text-sm font-bold text-[#1E1919]">المخطط غير متوفر لهذا الموقع</p>
        <p className="mt-1 text-xs text-[#6E6060]">
          الموقع: <span className="ltr-isolate font-semibold">{row.loginLocation || '—'}</span>
        </p>
      </div>
    );
  }

  const hall = FLOORPLANS[hallId];
  const isZeroSeat = statusKind === 'zero_seat';
  const matchedSeat: FloorplanSeat | undefined = !isZeroSeat
    ? hall.seats.find((s) => s.code === normalizedTarget)
    : undefined;

  const isOverlap = statusKind === 'overlap';
  const highlightFill = isOverlap ? '#D97706' : '#16A34A';
  const highlightStroke = isOverlap ? '#92400E' : '#14532D';
  const highlightHalo = isOverlap ? '#FDE68A' : '#BBF7D0';

  const firstSeat = hall.seats[0];

  // Smart tooltip placement:
  // - top row chairs: place below over the open desk top so it never clips at the top wall
  // - bottom cap chairs: place below into the open entrance space so it never overlaps adjacent inner chairs
  // - left/right chairs: place above
  const tooltipBelow = matchedSeat
    ? matchedSeat.orientation === 'top' ||
      matchedSeat.orientation === 'bottom' ||
      matchedSeat.y < 85
    : false;
  const tooltipYOffset = tooltipBelow ? 28 : -42;
  const clampedTooltipX = matchedSeat
    ? Math.max(64, Math.min(hall.viewBoxWidth - 64, matchedSeat.x))
    : 0;
  const pointerDx = matchedSeat ? matchedSeat.x - clampedTooltipX : 0;

  return (
    <section
      aria-label={`المخطط التفاعلي ${hall.titleAr}`}
      className="flex h-full flex-col overflow-hidden rounded-2xl border border-[#E2D6D4] bg-white shadow-sm"
    >
      {/* Card Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EFEAE8] bg-[#FAF7F6] px-4 py-2.5 sm:px-5">
        <div className="flex items-center gap-2">
          <span className="flex h-6 w-6 items-center justify-center rounded-md bg-bm-burgundy-soft text-bm-burgundy">
            <Compass className="h-3.5 w-3.5" />
          </span>
          <h4 className="text-xs font-bold text-[#1E1919] sm:text-sm">
            المخطط التفاعلي —{' '}
            <span className="ltr-isolate text-bm-burgundy">{hall.titleEn}</span>
          </h4>
        </div>

        <div className="flex items-center gap-2 text-[11px] font-semibold">
          {inspectedSeat && inspectedSeat !== normalizedTarget && (
            <span className="rounded-md border border-[#E7E0DD] bg-white px-2 py-0.5 text-[#3C3333]">
              معاينة: <span className="font-mono-ltr font-bold">{inspectedSeat}</span>
            </span>
          )}
          {matchedSeat && (
            <span
              className={`rounded-full px-2.5 py-0.5 font-mono-ltr font-bold text-white ${
                isOverlap ? 'bg-amber-600' : 'bg-emerald-600'
              }`}
            >
              {matchedSeat.code}
            </span>
          )}
        </div>
      </div>

      {/* SVG Floorplan Canvas */}
      <div className="relative flex-1 bg-[#FCFBFB] p-3 sm:p-4">
        <svg
          viewBox={`0 0 ${hall.viewBoxWidth} ${hall.viewBoxHeight}`}
          style={{ direction: 'ltr' }}
          className="h-auto w-full select-none"
          role="img"
          aria-label={`خريطة مقاعد ${hall.titleEn}`}
        >
          {/* Room Outer Walls */}
          <rect
            x={10}
            y={10}
            width={hall.viewBoxWidth - 20}
            height={hall.viewBoxHeight - 20}
            rx={16}
            fill="#FFFFFF"
            stroke="#D6CECC"
            strokeWidth={3}
          />

          {/* Subtle Doorway Gap at Entrance */}
          {hall.entranceLabel && (
            <g>
              <line
                x1={hall.entranceLabel.x - 42}
                y1={hall.viewBoxHeight - 10}
                x2={hall.entranceLabel.x + 42}
                y2={hall.viewBoxHeight - 10}
                stroke="#FFFFFF"
                strokeWidth={5}
              />
              <path
                d={`M ${hall.entranceLabel.x - 40} ${hall.viewBoxHeight - 10} Q ${
                  hall.entranceLabel.x - 40
                } ${hall.viewBoxHeight - 30} ${hall.entranceLabel.x - 16} ${
                  hall.viewBoxHeight - 30
                }`}
                fill="none"
                stroke="#C9BDBC"
                strokeWidth={1.5}
                strokeDasharray="3 3"
              />
              <text
                x={hall.entranceLabel.x}
                y={hall.entranceLabel.y}
                textAnchor="middle"
                fill="#7D6E6E"
                fontSize="12"
                fontWeight="600"
              >
                {hall.entranceLabel.text}
              </text>
            </g>
          )}

          {/* Desk Surface (U-shape or M-shape merged surface) */}
          <g>
            {/* Base shadow */}
            {hall.deskRects.map((rect, i) => (
              <rect
                key={`shadow-${i}`}
                x={rect.x}
                y={rect.y + 3}
                width={rect.w}
                height={rect.h}
                rx={6}
                fill="#E8DFDD"
              />
            ))}
            {/* Desk top fill */}
            {hall.deskRects.map((rect, i) => (
              <rect
                key={`desk-${i}`}
                x={rect.x}
                y={rect.y}
                width={rect.w}
                height={rect.h}
                rx={6}
                fill="#F4ECEA"
                stroke="#CBBABA"
                strokeWidth={1.5}
              />
            ))}
            {/* Re-fill interior joints seamlessly */}
            {hall.deskRects.map((rect, i) => (
              <rect
                key={`desk-fill-${i}`}
                x={rect.x + 1.5}
                y={rect.y + 1.5}
                width={rect.w - 3}
                height={rect.h - 3}
                rx={4}
                fill="#F6EFED"
              />
            ))}
          </g>

          {/* Hall Name Watermark inside Desk Top */}
          <text
            x={hall.viewBoxWidth / 2}
            y={116}
            textAnchor="middle"
            fill="#871E35"
            fontSize="14"
            fontWeight="700"
            opacity="0.82"
          >
            {hall.titleEn} ({hall.id === 'october' ? 'U-Layout' : 'M-Layout'})
          </text>

          {/* Subtle Top-Right Start Indicator (01 clockwise) */}
          {firstSeat && (
            <text
              x={hall.viewBoxWidth - 88}
              y={30}
              textAnchor="middle"
              fill="#7D6E6E"
              fontSize="10.5"
              fontWeight="600"
            >
              بداية الترقيم (01) ↻
            </text>
          )}

          {/* All Seats */}
          {hall.seats.map((seat) => {
            const isTarget = Boolean(matchedSeat && seat.code === matchedSeat.code);
            const isInspected = inspectedSeat === seat.code && !isTarget;
            const backrest = getBackrestStyle(seat.orientation);

            return (
              <g
                key={seat.code}
                transform={`translate(${seat.x}, ${seat.y})`}
                onClick={() => setInspectedSeat(seat.code)}
                onMouseEnter={() => setInspectedSeat(seat.code)}
                onMouseLeave={() => setInspectedSeat((curr) => (curr === seat.code ? null : curr))}
                style={{ cursor: 'pointer' }}
              >
                {/* Pulsing Halo for Target Seat */}
                {isTarget && (
                  <>
                    <rect
                      x={-26}
                      y={-18}
                      width={52}
                      height={36}
                      rx={10}
                      fill={highlightHalo}
                      opacity={0.7}
                    >
                      <animate
                        attributeName="opacity"
                        values="0.85;0.25;0.85"
                        dur="1.8s"
                        repeatCount="indefinite"
                      />
                    </rect>
                  </>
                )}

                {/* Chair Backrest Indicator */}
                <rect
                  x={backrest.x}
                  y={backrest.y}
                  width={backrest.w}
                  height={backrest.h}
                  rx={2}
                  fill={isTarget ? highlightStroke : isInspected ? '#871E35' : '#C9BDBC'}
                />

                {/* Seat Pill */}
                <rect
                  x={-20}
                  y={-13}
                  width={40}
                  height={26}
                  rx={6}
                  fill={isTarget ? highlightFill : isInspected ? '#FBF3F5' : '#FFFFFF'}
                  stroke={isTarget ? highlightStroke : isInspected ? '#871E35' : '#BEB3B1'}
                  strokeWidth={isTarget ? 2 : 1.3}
                />

                {/* Seat Code Label */}
                <text
                  x={0}
                  y={3.5}
                  textAnchor="middle"
                  fill={isTarget ? '#FFFFFF' : isInspected ? '#871E35' : '#4C4141'}
                  fontSize={isTarget ? '10.5' : '9.5'}
                  fontWeight="700"
                  fontFamily="IBM Plex Mono, monospace"
                >
                  {seat.code}
                </text>
              </g>
            );
          })}

          {/* Floating "Your Seat!" Pin Callout rendered last so it sits above all desks/chairs */}
          {matchedSeat && (
            <g
              transform={`translate(${clampedTooltipX}, ${matchedSeat.y + tooltipYOffset})`}
              pointerEvents="none"
            >
              <rect
                x={-48}
                y={-14}
                width={96}
                height={26}
                rx={7}
                fill="#1E1919"
                stroke={isOverlap ? '#F59E0B' : '#22C55E'}
                strokeWidth={1.5}
              />
              {/* Pointer triangle */}
              {tooltipBelow ? (
                <polygon
                  points={`${pointerDx - 6},-14 ${pointerDx + 6},-14 ${pointerDx},-20`}
                  fill="#1E1919"
                />
              ) : (
                <polygon
                  points={`${pointerDx - 6},12 ${pointerDx + 6},12 ${pointerDx},18`}
                  fill="#1E1919"
                />
              )}
              <text
                x={0}
                y={3}
                textAnchor="middle"
                fill="#FFFFFF"
                fontSize="11.5"
                fontWeight="700"
              >
                مكانك هنا!
              </text>
            </g>
          )}
        </svg>

        {/* Zero Seat Overlay Message */}
        {isZeroSeat && (
          <div className="mt-2 flex items-center justify-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-800">
            <OctagonAlert className="h-4 w-4 shrink-0 text-rose-600" />
            <span>لا يوجد كرسي محدد لك حالياً في {hall.titleEn} (Zero Seat)</span>
          </div>
        )}

        {/* Unmapped Seat Fallback Notice */}
        {!isZeroSeat && !matchedSeat && row.seat && (
          <div className="mt-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-center text-xs font-semibold text-amber-900">
            الكرسي <span className="font-mono-ltr font-bold">{normalizedTarget}</span> خارج نطاق
            المخطط الحالي ({hall.seats[0]?.code} – {hall.seats[hall.seats.length - 1]?.code})
          </div>
        )}
      </div>

      {/* Legend Footer */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#EFEAE8] bg-[#FAF7F6] px-4 py-2 text-[11px] text-[#534747] sm:px-5">
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1.5 font-semibold">
            <span
              className={`h-2.5 w-2.5 rounded-xs ${
                isZeroSeat ? 'bg-rose-500' : isOverlap ? 'bg-amber-500' : 'bg-emerald-600'
              }`}
            />
            <span>{isZeroSeat ? 'بدون كرسي' : isOverlap ? 'موقعك (Overlap)' : 'موقعك الحالي'}</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-xs border border-[#BEB3B1] bg-white" />
            <span>باقي المقاعد</span>
          </span>
        </div>

        <span className="text-[10.5px] text-[#7D6E6E]">
          اضغط على أي مقعد لمعاينة رقمه
        </span>
      </div>
    </section>
  );
}
