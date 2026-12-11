import { useToast } from "@/hooks/useToast";
import { useTranslation } from "react-i18next";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { quizKeys, quizService } from "@/services/quiz";
import type { UUID } from "@/types";

export function useQuizOverview() {
  return useQuery({ queryKey: quizKeys.overview(), queryFn: quizService.overview });
}

export function useQuizDaily() {
  return useQuery({ queryKey: quizKeys.daily(), queryFn: quizService.daily });
}

export function useQuizDailyAnswer() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: quizService.answerDaily,
    onSuccess: () => client.invalidateQueries({ queryKey: quizKeys.daily() }),
  });
}

/** One round, frozen while it is played: a refetch would swap the questions
 * under the sailor. `run` asks for a new one. */
export function useQuizRound(topicId: UUID | null, run: number) {
  return useQuery({
    queryKey: quizKeys.round(topicId, run),
    queryFn: () => quizService.round(topicId),
    staleTime: Infinity,
    gcTime: 0,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
}

export function useQuizAnswer() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: quizService.answer,
    onSuccess: () => client.invalidateQueries({ queryKey: quizKeys.overview() }),
  });
}

/** Invalidates both the management lists and what sailors see. */
export function useQuizWrite<T>(write: (value: T) => Promise<unknown>, done: () => void) {
  const { t } = useTranslation();
  const { notify } = useToast();
  const client = useQueryClient();
  return useMutation({
    mutationFn: write,
    onSuccess: async () => {
      done();
      notify(t("common.saved"), "success");
      await client.invalidateQueries({ queryKey: quizKeys.all });
    },
    onError: () => notify(t("errors.generic"), "error"),
  });
}
