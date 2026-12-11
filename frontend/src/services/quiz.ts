import { api } from "@/api/client";
import type {
  QuizDaily,
  QuizManagedTopic,
  QuizOverview,
  QuizQuestion,
  QuizQuestionFields,
  QuizRoundQuestion,
  QuizTopicFields,
  QuizVerdict,
  UUID,
} from "@/types";

/** The sailor's own calendar day, which is what "of the day" means to them. */
export const localDay = (now = new Date()) =>
  [now.getFullYear(), now.getMonth() + 1, now.getDate()]
    .map((n) => String(n).padStart(2, "0"))
    .join("-");

export const quizKeys = {
  all: ["quiz"] as const,
  overview: () => ["quiz", "overview"] as const,
  round: (topicId: UUID | null, run: number) => ["quiz", "round", topicId, run] as const,
  daily: () => ["quiz", "daily"] as const,
  manageDaily: () => ["quiz", "manage", "daily"] as const,
  manageTopics: () => ["quiz", "manage", "topics"] as const,
  manageQuestions: (topicId: UUID) => ["quiz", "manage", "questions", topicId] as const,
};

export const quizService = {
  overview: () => api.get<QuizOverview>("/quiz"),
  round: (topicId: UUID | null) =>
    api.get<QuizRoundQuestion[]>(`/quiz/round${topicId ? `?topic_id=${topicId}` : ""}`),
  answer: (body: { question_id: UUID; choice: number }) =>
    api.post<QuizVerdict>("/quiz/answers", body),

  daily: () => api.get<QuizDaily>(`/quiz/daily?day=${localDay()}`),
  answerDaily: (choice: number) =>
    api.post<QuizVerdict>("/quiz/daily", { day: localDay(), choice }),
  manageDaily: () => api.get<QuizQuestion[]>("/quiz/manage/daily/questions"),
  manageTopics: () => api.get<QuizManagedTopic[]>("/quiz/manage/topics"),
  saveTopic: (id: UUID | null, body: QuizTopicFields) =>
    id
      ? api.patch<QuizManagedTopic>(`/quiz/manage/topics/${id}`, body)
      : api.post<QuizManagedTopic>("/quiz/manage/topics", body),
  removeTopic: (id: UUID) => api.del<void>(`/quiz/manage/topics/${id}`),
  manageQuestions: (topicId: UUID) =>
    api.get<QuizQuestion[]>(`/quiz/manage/topics/${topicId}/questions`),
  saveQuestion: (id: UUID | null, body: QuizQuestionFields) =>
    id
      ? api.patch<QuizQuestion>(`/quiz/manage/questions/${id}`, body)
      : api.post<QuizQuestion>("/quiz/manage/questions", body),
  removeQuestion: (id: UUID) => api.del<void>(`/quiz/manage/questions/${id}`),
};
