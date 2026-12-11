import { api } from "@/api/client";
import type { GameOuting, Gamification, UUID } from "@/types";

export const gamificationKeys = {
  all: ["gamification"] as const,
  summary: () => ["gamification", "summary"] as const,
  outing: (sessionId: UUID) => ["gamification", "outing", sessionId] as const,
};

const tz = () => `tz_offset_minutes=${-new Date().getTimezoneOffset()}`;

export const gamificationService = {
  summary: () => api.get<Gamification>(`/users/me/gamification?${tz()}`),
  outing: (sessionId: UUID) =>
    api.get<GameOuting | null>(`/users/me/gamification/outings/${sessionId}?${tz()}`),
  markSeen: () => api.post<void>("/users/me/gamification/seen"),
};
