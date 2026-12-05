import { SeatPlanRow } from '../../shared/types';

export type ResolvedSeatStatus = 'no_issue' | 'overlap' | 'zero_seat';

export function resolveSeatStatus(row: Pick<SeatPlanRow, 'seatStatus' | 'seat'>): ResolvedSeatStatus {
  const status = (row.seatStatus ?? '').trim().toLowerCase();
  const seat = (row.seat ?? '').trim();

  if (status === 'zero seat' || seat === '0' || seat === '') {
    return 'zero_seat';
  }
  if (status === 'overlap') {
    return 'overlap';
  }
  return 'no_issue';
}

export function formatUpdatedAt(isoString: string | null | undefined): string {
  if (!isoString) return '—';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return isoString;

  try {
    return new Intl.DateTimeFormat('ar-EG', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    }).format(date);
  } catch {
    return date.toLocaleString();
  }
}
