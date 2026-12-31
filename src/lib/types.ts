export type EventStatus = "draft" | "open" | "closed";
export type EventAccess = "list" | "open";
/** ສິ່ງທີ່ຈໍໃຫຍ່ສະແດງ, admin ເປັນຜູ້ຄຸມ */
export const SCREENS = ["all", "vote", "score", "qr"] as const;
export type Screen = (typeof SCREENS)[number];

export interface Candidate {
  id: string;
  name: string;
  detail: string;
  /** id ຂອງຮູບ (/api/images/{id}), "" = ບໍ່ມີຮູບ */
  image: string;
}

export interface Criterion {
  id: string;
  name: string;
  max: number;
}

export interface EventSettings {
  title: string;
  access: EventAccess;
  useScore: boolean;
  useVote: boolean;
  /** ໂຫວດຫຍັງ, "" = ບໍ່ໄດ້ຕັ້ງ */
  voteTitle: string;
  maxPicks: number;
  allowEdit: boolean;
  showResults: boolean;
  candidates: Candidate[];
  criteria: Criterion[];
}

/** ງານທີ່ຈັດຮູບແບບແລ້ວ: candidates ແລະ criteria ຮຽງຕາມ order */
export interface EventView extends EventSettings {
  id: string;
  status: EventStatus;
  screen: Screen;
  createdAt: number;
  closedAt: number;
}

export interface Counts {
  ballots: number;
  voters: number;
}

export interface CandidateResult {
  votes?: number;
  sum?: number;
  criteria?: Record<string, number>;
}
export type Results = Record<string, CandidateResult>;

export type Scores = Record<string, Record<string, number>>;

/** ຮູບແບບທີ່ເກັບໃນ ballots/{eventId}/{key}. RTDB ບໍ່ເກັບ object ຫວ່າງ ຈຶ່ງເປັນ optional */
export interface Ballot {
  scores?: Scores;
  picks?: Record<string, true>;
  at: number;
}

export interface VoterRow {
  id: string;
  name: string;
  code: string;
  voted: boolean;
}

/** ສິ່ງທີ່ໜ້າ /vote ໄດ້ຮັບ. ບໍ່ມີ ballot, ລາຍຊື່ ຫຼື ຜົນຄະແນນ */
export interface VoteState {
  status: EventStatus;
  event: EventSettings | null;
  me: { key: string; name: string; submitted: boolean } | null;
}

export interface AdminEventSummary {
  id: string;
  title: string;
  status: EventStatus;
  access: EventAccess;
  candidates: number;
  counts: Counts;
}

export interface AdminEventDetail {
  event: EventView;
  counts: Counts;
  results: Results;
  hasBallots: boolean;
}
