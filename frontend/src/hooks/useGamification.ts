import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { gamificationKeys, gamificationService } from "@/services/gamification";
import type { Gamification, UUID } from "@/types";

export function useGamification(enabled = true) {
  return useQuery({
    queryKey: gamificationKeys.summary(),
    queryFn: gamificationService.summary,
    enabled,
  });
}

export function useOutingDebrief(sessionId: UUID, enabled: boolean) {
  return useQuery({
    queryKey: gamificationKeys.outing(sessionId),
    queryFn: () => gamificationService.outing(sessionId),
    enabled,
  });
}

export function useMarkAchievementsSeen() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: gamificationService.markSeen,
    // Cleared up front so the celebration closes at once, even offline.
    onMutate: () =>
      client.setQueryData<Gamification>(gamificationKeys.summary(), (data) =>
        data ? { ...data, unseen: [] } : data,
      ),
  });
}
