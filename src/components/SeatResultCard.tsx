import {
  AlertTriangle,
  Armchair,
  CheckCircle2,
  Clock,
  Hash,
  Layers,
  MapPin,
  OctagonAlert,
  User,
  Users,
} from 'lucide-react';
import { SeatPlanRow } from '../../shared/types';
import { resolveSeatStatus } from '../utils/formatters';

interface SeatResultCardProps {
  row: SeatPlanRow;
  isDuplicateCisco?: boolean;
}

export function SeatResultCard({ row, isDuplicateCisco }: SeatResultCardProps) {
  const statusKind = resolveSeatStatus(row);
  const displaySeat = row.seat && row.seat !== '0' ? row.seat : '0';

  const statusStyles = {
    no_issue: {
      border: 'border-[#E2D6D4]',
      badge: 'bg-emerald-50 text-emerald-800 border-emerald-200',
      seatBox: 'bg-bm-burgundy text-white shadow-bm-burgundy/20 ring-1 ring-inset ring-white/10',
      seatAccent: 'bg-bm-gold',
      icon: <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />,
      badgeLabel: row.seatStatus || 'No issue',
    },
    overlap: {
      border: 'border-amber-300',
      badge: 'bg-amber-50 text-amber-900 border-amber-300',
      seatBox: 'bg-amber-600 text-white shadow-amber-600/20',
      seatAccent: 'bg-amber-300',
      icon: <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />,
      badgeLabel: row.seatStatus || 'Overlap',
    },
    zero_seat: {
      border: 'border-rose-300',
      badge: 'bg-rose-50 text-rose-800 border-rose-300',
      seatBox: 'bg-rose-700 text-white shadow-rose-700/20',
      seatAccent: 'bg-rose-300',
      icon: <OctagonAlert className="h-4 w-4 shrink-0 text-rose-600" />,
      badgeLabel: row.seatStatus || 'Zero Seat',
    },
  }[statusKind];

  return (
    <article
      className={`overflow-hidden rounded-2xl border bg-white shadow-sm transition-shadow hover:shadow-md ${statusStyles.border}`}
    >
      {/* Top Status & Shift Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EFEAE8] bg-[#FAF7F6] px-4 py-2.5 sm:px-5">
        <div className="flex items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold ltr-isolate ${statusStyles.badge}`}
          >
            {statusStyles.icon}
            <span>{statusStyles.badgeLabel}</span>
          </span>

          {isDuplicateCisco && (
            <span className="inline-flex items-center rounded-full border border-bm-gold-border bg-bm-gold-soft px-2.5 py-0.5 text-[11px] font-bold text-bm-burgundy">
              Cisco مشترك
            </span>
          )}
        </div>

        <div className="inline-flex items-center gap-1.5 rounded-lg bg-white px-2.5 py-1 text-xs font-semibold text-[#3C3333] ring-1 ring-[#E7E0DD]">
          <Clock className="h-3.5 w-3.5 text-bm-burgundy" />
          <span className="text-[#6E6060]">الشيفت:</span>
          <span className="font-mono-ltr font-bold text-[#1E1919]">{row.shift || '—'}</span>
        </div>
      </div>

      {/* Hero Seat + Location + Area Section */}
      <div className="p-4 sm:p-5">
        <div className="flex flex-col gap-3">
          {/* Seat Number Hero Box */}
          <div
            className={`relative flex items-center justify-between gap-3 overflow-hidden rounded-2xl px-4 py-3.5 shadow-sm ${statusStyles.seatBox}`}
          >
            <div className={`absolute inset-x-0 top-0 h-1 ${statusStyles.seatAccent}`} />
            <div className="flex items-center gap-2 text-xs font-semibold opacity-95 sm:text-sm">
              <Armchair className="h-4 w-4 shrink-0" />
              <span>رقم الكرسي (Seat)</span>
            </div>
            <div className="font-mono-ltr text-3xl font-bold tracking-tight sm:text-4xl">
              {statusKind === 'zero_seat' && displaySeat === '0' ? '0' : displaySeat}
            </div>
          </div>

          {/* Login Location & Login Area */}
          <div className="grid grid-cols-2 gap-2.5">
            <div className="flex flex-col justify-center rounded-xl border border-[#EAE2DF] bg-[#FAF7F6]/80 px-3.5 py-2.5">
              <div className="mb-1 flex items-center gap-1.5 text-[11px] font-medium text-[#6E6060] sm:text-xs">
                <MapPin className="h-3.5 w-3.5 shrink-0 text-bm-burgundy" />
                <span className="truncate">الموقع (Location)</span>
              </div>
              <div className="ltr-isolate truncate text-right text-sm font-bold text-[#1E1919] sm:text-base">
                {row.loginLocation || '—'}
              </div>
            </div>

            <div className="flex flex-col justify-center rounded-xl border border-[#EAE2DF] bg-[#FAF7F6]/80 px-3.5 py-2.5">
              <div className="mb-1 flex items-center gap-1.5 text-[11px] font-medium text-[#6E6060] sm:text-xs">
                <Layers className="h-3.5 w-3.5 shrink-0 text-bm-gold-deep" />
                <span className="truncate">المنطقة (Area)</span>
              </div>
              <div className="ltr-isolate truncate text-right text-sm font-bold text-[#1E1919] sm:text-base">
                {row.loginArea ? row.loginArea : '—'}
              </div>
            </div>
          </div>
        </div>

        {/* Agent Details */}
        <div className="mt-4 grid grid-cols-1 gap-2.5 rounded-xl border border-[#EFEAE8] bg-[#FAF7F6]/65 p-3.5 sm:grid-cols-3">
          <div className="sm:col-span-2">
            <div className="mb-0.5 flex items-center gap-1.5 text-[11px] font-semibold text-[#6E6060]">
              <User className="h-3.5 w-3.5 text-[#8D7F7F]" />
              <span>اسم الموظف (Agent Name)</span>
            </div>
            <div className="ltr-isolate text-right text-sm font-bold text-[#1E1919] sm:text-base">
              {row.agentName}
            </div>
          </div>

          <div>
            <div className="mb-0.5 flex items-center gap-1.5 text-[11px] font-semibold text-[#6E6060]">
              <Hash className="h-3.5 w-3.5 text-[#8D7F7F]" />
              <span>رقم Cisco</span>
            </div>
            <div className="font-mono-ltr text-right text-base font-bold text-bm-burgundy">
              {row.cisco}
            </div>
          </div>

          <div className="border-t border-[#E7E0DD] pt-2.5 sm:col-span-3">
            <div className="mb-0.5 flex items-center gap-1.5 text-[11px] font-semibold text-[#6E6060]">
              <Users className="h-3.5 w-3.5 text-[#8D7F7F]" />
              <span>قائد الفريق (Team Leader)</span>
            </div>
            <div className="ltr-isolate text-right text-sm font-semibold text-[#3C3333]">
              {row.teamLeader || '—'}
            </div>
          </div>
        </div>

        {/* Status-specific Callouts */}
        {statusKind === 'overlap' && (
          <div
            role="note"
            className="mt-3.5 flex items-start gap-2.5 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-3 text-sm font-semibold text-amber-950"
          >
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
            <span>يوجد Overlap على الكرسي مع الشيفت السابق</span>
          </div>
        )}

        {statusKind === 'zero_seat' && (
          <div
            role="alert"
            className="mt-3.5 flex items-start gap-2.5 rounded-xl border border-rose-300 bg-rose-50 px-3.5 py-3 text-sm font-bold text-rose-950"
          >
            <OctagonAlert className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
            <span>لا يوجد كرسي مخصص — يرجى الرجوع للـ Team Leader</span>
          </div>
        )}
      </div>
    </article>
  );
}
