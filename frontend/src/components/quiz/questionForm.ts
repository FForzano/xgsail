import { withDefaults } from "@/components/quiz/figure";
import type { QuizFigure, QuizQuestion, QuizQuestionFields, UUID } from "@/types";

const OPTION_ROWS = 4;

/** The editor's flat shape: always four rows, Italian and English aligned. */
export interface QuestionForm {
  prompt: string;
  options: string[];
  explanation: string;
  promptEn: string;
  optionsEn: string[];
  explanationEn: string;
  correct: number;
  source: string;
  /** The diagram as JSON text; empty for none. */
  figure: string;
  published: boolean;
}

const rows = (options: string[] = []) =>
  Array.from({ length: OPTION_ROWS }, (_, i) => options[i] ?? "");

export function toQuestionForm(question: QuizQuestion | null): QuestionForm {
  return {
    prompt: question?.content_it.prompt ?? "",
    options: rows(question?.content_it.options),
    explanation: question?.content_it.explanation ?? "",
    promptEn: question?.content_en?.prompt ?? "",
    optionsEn: rows(question?.content_en?.options),
    explanationEn: question?.content_en?.explanation ?? "",
    correct: question?.correct_index ?? 0,
    source: question?.source_ref ?? "",
    figure: question?.figure ? JSON.stringify(question.figure, null, 1) : "",
    published: question?.published ?? true,
  };
}

/** The figure text as a figure with every list present, as the server stores
 * it; null when it is empty or not a figure at all. The server still has the
 * last word on what a valid one is. */
export function parseFigure(text: string): QuizFigure | null {
  if (!text.trim()) return null;
  try {
    const raw = JSON.parse(text) as Partial<QuizFigure> | null;
    if (!raw || typeof raw !== "object" || typeof raw.alt_it !== "string") return null;
    return withDefaults(raw as QuizFigure);
  } catch {
    return null;
  }
}

/** Empty rows are dropped, so the right answer is re-indexed; returns the name
 * of the problem instead when the form can't make a question. */
export function toQuestionFields(
  topicId: UUID | null,
  form: QuestionForm,
): QuizQuestionFields | "needOptions" | "needEnglish" | "badFigure" {
  const used = form.options.flatMap((option, i) => (option.trim() ? [i] : []));
  if (used.length < 2 || !used.includes(form.correct)) return "needOptions";

  const english =
    form.promptEn.trim() || form.optionsEn.some((o) => o.trim()) || form.explanationEn.trim();
  if (
    english &&
    (!form.promptEn.trim() ||
      form.optionsEn.some((o, i) => !!o.trim() !== used.includes(i)))
  ) {
    return "needEnglish";
  }

  const figure = parseFigure(form.figure);
  if (form.figure.trim() && !figure) return "badFigure";

  return {
    topic_id: topicId,
    content_it: {
      prompt: form.prompt,
      options: used.map((i) => form.options[i]!),
      explanation: form.explanation,
    },
    content_en: english
      ? {
          prompt: form.promptEn,
          options: used.map((i) => form.optionsEn[i]!),
          explanation: form.explanationEn,
        }
      : null,
    correct_index: used.indexOf(form.correct),
    source_ref: form.source.trim() || null,
    figure,
    published: form.published,
  };
}
