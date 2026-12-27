import { useEffect, useMemo, useRef, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Check, X } from "lucide-react";
import type { QuizAsked, QuizFigure, QuizVerdict } from "@/types";
import { FigureView } from "@/components/quiz/FigureView";
import { pickLang } from "@/components/quiz/labels";
import styles from "./QuestionBoard.module.css";

/** A shuffled display order of the options, holding their original indexes:
 * the bank lists the right answer first. */
export function shuffled(length: number): number[] {
  const order = Array.from({ length }, (_, i) => i);
  for (let i = length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [order[i], order[j]] = [order[j]!, order[i]!];
  }
  return order;
}

/** One question and, once answered, its verdict. The caller owns the answer
 * call, so a round and the question of the day share the same face. */
export function QuestionBoard({
  it,
  en,
  figure,
  choice,
  verdict,
  pending,
  failed,
  onPick,
  nextLabel,
  onNext,
}: {
  it: QuizAsked;
  en: QuizAsked | null;
  figure: QuizFigure | null;
  choice: number | null;
  verdict: (QuizVerdict & { explanation_it: string }) | undefined;
  pending: boolean;
  failed: boolean;
  onPick: (original: number) => void;
  /** Without these there is no button after the verdict. */
  nextLabel?: string;
  onNext?: () => void;
}): ReactNode {
  const { t, i18n } = useTranslation();
  const content = pickLang(i18n.language, it, en);
  const order = useMemo(() => shuffled(it.options.length), [it.options.length]);
  const nextRef = useRef<HTMLButtonElement>(null);
  const drawn = it.option_figures ?? [];
  const pictured = drawn.some(Boolean);

  useEffect(() => {
    if (!verdict) return;
    nextRef.current?.focus({ preventScroll: true });
    nextRef.current?.scrollIntoView({ block: "nearest" });
  }, [verdict]);

  return (
    <>
      <h1 className={styles.prompt}>{content.prompt}</h1>
      {figure && <FigureView figure={figure} />}
      <div className={`${styles.options} ${pictured ? styles.pictured : ""}`}>
        {order.map((original, slot) => {
          const right = verdict?.correct_index === original;
          const wrong = !!verdict && choice === original && !right;
          return (
            <button
              key={original}
              type="button"
              className={[
                styles.option,
                choice === original ? styles.picked : "",
                right ? styles.right : "",
                wrong ? styles.wrong : "",
                verdict && !right && !wrong ? styles.faded : "",
              ].join(" ")}
              disabled={pending || !!verdict}
              aria-pressed={choice === original}
              onClick={() => onPick(original)}
            >
              <span className={styles.letter}>
                {right ? (
                  <Check size={16} strokeWidth={3} aria-label={t("quiz.right")} />
                ) : wrong ? (
                  <X size={16} strokeWidth={3} aria-label={t("quiz.wrong")} />
                ) : (
                  "ABCDEF"[slot]
                )}
              </span>
              <span className={styles.caption}>
                {drawn[original] && <FigureView figure={drawn[original]} />}
                <span>{content.options[original]}</span>
              </span>
            </button>
          );
        })}
      </div>

      {failed && (
        <p className="sf-form__error" role="alert">
          {t("quiz.answerError")}
        </p>
      )}

      <div aria-live="polite">
        {verdict && (
          <div className={`${styles.explain} ${verdict.correct ? styles.explainRight : ""}`}>
            <p className={verdict.correct ? styles.verdictRight : styles.verdictWrong}>
              {t(verdict.correct ? "quiz.correct" : "quiz.incorrect")}
            </p>
            <p>{pickLang(i18n.language, verdict.explanation_it, verdict.explanation_en)}</p>
            {verdict.source_ref && <p className={styles.source}>{verdict.source_ref}</p>}
          </div>
        )}
      </div>

      {verdict && onNext && (
        <button
          ref={nextRef}
          type="button"
          className={`sf-btn sf-btn--primary ${styles.big}`}
          onClick={onNext}
        >
          {nextLabel}
        </button>
      )}
    </>
  );
}
