export interface Candidate {
  id: string;
  inviteId: number;
  firstName: string;
  lastName: string;
}

export interface RankedCandidate extends Candidate {
  votes: number;
}

export type RankingLimit = 3 | 5;
export type DisplayVisibilityField = 'showRanking' | 'showQr';

export interface DisplaySettings {
  showRanking: boolean;
  showQr: boolean;
  rankingLimit: RankingLimit;
}

export interface StageSnapshot extends DisplaySettings {
  joinUrl: string | null;
  top: RankedCandidate[];
}

export interface MiniAppSnapshot {
  candidates: Candidate[];
  votedForId: string | null;
  invitedCandidateId: string | null;
}

export interface TelegramVoter {
  telegramId: string;
  firstName: string;
  lastName: string | null;
  username: string | null;
  votedAt: string;
}

export const POLL_UPDATED = 'poll:updated';
