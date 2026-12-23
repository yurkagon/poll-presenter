import type {
  Candidate, DisplaySettings, DisplayVisibilityField, MiniAppSnapshot, RankedCandidate, RankingLimit, StageSnapshot, TelegramVoter,
} from '@shared/types';

export class ApiError extends Error {
  constructor(readonly status: number) {
    super(`HTTP ${status}`);
  }
}

let refreshPromise: Promise<boolean> | null = null;

function refreshSession() {
  refreshPromise ??= fetch('/api/auth/refresh', { method: 'POST', credentials: 'same-origin' })
    .then(response => response.ok)
    .catch(() => false)
    .finally(() => { refreshPromise = null; });
  return refreshPromise;
}

async function request<T>(path: string, init?: RequestInit, refresh = false): Promise<T> {
  const response = await fetch(`/api${path}`, { ...init, cache: 'no-store' });
  if (response.status === 401 && refresh && await refreshSession()) return request<T>(path, init);
  if (!response.ok) throw new ApiError(response.status);
  if (response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
}

function json(method: 'POST' | 'PATCH', payload: unknown): RequestInit {
  return {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  };
}

function miniAppRequest(initData: string, init?: RequestInit): RequestInit {
  return {
    ...init,
    credentials: 'omit',
    headers: { ...init?.headers, 'X-Telegram-Init-Data': initData },
  };
}

export const api = {
  auth: {
    login: (nickname: string, password: string) => request('/auth/login', json('POST', { nickname, password })),
    logout: () => request<void>('/auth/logout', { method: 'POST' }),
    me: () => request('/auth/me', undefined, true),
  },
  stage: (signal?: AbortSignal) => request<StageSnapshot>('/stage', { signal }),
  joinLink: (signal?: AbortSignal) => request<{ url: string | null }>('/telegram/link', { signal }),
  invitation: (id: string, signal?: AbortSignal) =>
    request<{ url: string }>(`/candidates/${id}/invitation`, { signal }),
  miniApp: (initData: string, signal?: AbortSignal) =>
    request<MiniAppSnapshot>('/miniapp', miniAppRequest(initData, { signal })),
  vote: (initData: string, candidateId: string) =>
    request<{ votedForId: string }>('/miniapp/vote', miniAppRequest(initData, json('POST', { candidateId }))),
  admin: {
    candidates: (signal?: AbortSignal) => request<RankedCandidate[]>('/admin/candidates', { signal }, true),
    addCandidate: (firstName: string, lastName: string) =>
      request<Candidate>('/admin/candidates', json('POST', { firstName, lastName }), true),
    renameCandidate: (id: string, firstName: string, lastName: string) =>
      request<Candidate>(`/admin/candidates/${id}`, json('PATCH', { firstName, lastName }), true),
    removeCandidate: (id: string) =>
      request<void>(`/admin/candidates/${id}`, { method: 'DELETE' }, true),
    voters: (id: string, signal?: AbortSignal) =>
      request<TelegramVoter[]>(`/admin/candidates/${id}/voters`, { signal }, true),
    display: (signal?: AbortSignal) => request<DisplaySettings>('/admin/display', { signal }, true),
    setDisplay: (field: DisplayVisibilityField, visible: boolean) =>
      request<DisplaySettings>('/admin/display', json('PATCH', { field, visible }), true),
    setRankingLimit: (rankingLimit: RankingLimit) =>
      request<DisplaySettings>('/admin/display/ranking-limit', json('PATCH', { rankingLimit }), true),
  },
};
