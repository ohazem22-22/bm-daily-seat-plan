export type SeatStatus = 'No issue' | 'Overlap' | 'Zero Seat' | string;

export interface SeatPlanRow {
  date: string;
  cisco: string;
  agentName: string;
  teamLeader: string;
  loginLocation: string;
  loginArea: string;
  shift: string;
  seat: string;
  seatStatus: SeatStatus;
}

export interface StoredSeatPlan {
  date: string;
  updatedAt: string;
  rows: SeatPlanRow[];
}

export interface MetaResponse {
  date: string | null;
  updatedAt: string | null;
  totalAgents: number;
}

export interface SearchResponse {
  query: string;
  date: string | null;
  updatedAt: string | null;
  count: number;
  results: SeatPlanRow[];
  hasDuplicateCisco?: boolean;
  noPlan?: boolean;
  error?: string;
  code?: string;
}

export interface UploadResponse {
  ok: boolean;
  count?: number;
  date?: string;
  updatedAt?: string;
  error?: string;
}
