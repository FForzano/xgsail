import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Check, ChevronRight, Sun, X } from "lucide-react";
import { useQuizDaily, useQuizDailyAnswer } from "@/hooks/useQuiz";
import { DailyRecap } from "@/components/quiz/DailyRecap";
import { DailyWeek } from "@/components/quiz/DailyWeek";
import { shuffled } from "@/components/quiz/QuestionBoard";
import { TacticFigure } from "@/components/quiz/TacticFigure";
import { pickLang } from "@/components/quiz/labels";
import type { QuizDaily } from "@/types";
import styles from "./DailyQuestion.module.css";

type Asked = NonNullable<QuizDaily["question"]>;
type Given = NonNullable<QuizDaily["answer"]>;

const LETTERS = "ABCDEF";

function Letter({ slot, right, wrong }: { slot: number; right: boolean; wrong: boolean }) {
  const { t } = useTranslation();
  if (right) return <Check size={16} strokeWidth={3} aria-label={t("quiz.right")} />;
  if (wrong) return <X size={16} strokeWidth={3} aria-label={t("quiz.wrong")} />;
  return <>{LETTERS[slot]}</>;
}

function Options({
  question,
  given,
  picked,
  pending,
  onPick,
}: {
  question: Asked;
  given: Given | null;
  picked: number | null;
  pending: boolean;
  onPick: (choice: number) => void;
}) {
  const { i18n } = useTranslation();
  const content = pickLang(i18n.language, question.content_it, question.content_en);
  const order = useMemo(() => shuffled(content.options.length), [content.options.length]);
  const chosen = given?.choice ?? picked;

  return (
    <div className={styles.options}>
      {order.map((original, slot) => {
        const right = given?.correct_index === original;
        const wrong = !!given && chosen === original && !right;
        const state = right ? styles.right : wrong ? styles.wrong : "";
        return (
          <button
            key={original}
            type="button"
            className={`${styles.option} ${state} ${given && !state ? styles.faded : ""}`}
            disabled={pending || !!given}
            onClick={() => onPick(original)}
          >
            <span className={styles.letter}>
              <Letter slot={slot} right={right} wrong={wrong} />
            </span>
            <span>{content.options[original]}</span>
          </button>
        );
      })}
    </div>
  );
}

function Verdict({ given }: { given: Given }) {
  const { t, i18n } = useTranslation();
  const why = pickLang(i18n.language, given.explanation_it, given.explanation_en);
  return (
    <div className={styles.verdict} aria-live="polite">
      <p className={given.correct ? styles.verdictRight : styles.verdictWrong}>
        {t(given.correct ? "quiz.correct" : "quiz.incorrect")}
      </p>
      <p className={styles.why}>{why}</p>
      {given.source_ref && <p className={styles.source}>{given.source_ref}</p>}
    </div>
  );
}

/** A finished day is one slim row: the quiz stays in view without asking again. */
function Done({ week, correct }: { week: QuizDaily["week"]; correct: boolean }) {
  const { t } = useTranslation();
  return (
    <Link to="/quiz" className={styles.slim}>
      <span className={`${styles.sun} ${styles.sunDone}`}>
        <Sun size={20} strokeWidth={1.8} aria-hidden="true" />
      </span>
      <span className={styles.slimText}>
        <span className={styles.title}>{t("quiz.daily.title")}</span>
        <span className={styles.sub}>{t(correct ? "quiz.correct" : "quiz.daily.doneShort")}</span>
      </span>
      <DailyWeek week={week} compact />
      <ChevronRight size={18} aria-hidden="true" className={styles.chev} />
    </Link>
  );
}

function Head({ done }: { done: boolean }) {
  const { t } = useTranslation();
  return (
    <header className={styles.head}>
      <span className={`${styles.sun} ${done ? styles.sunDone : ""}`}>
        <Sun size={22} strokeWidth={1.8} aria-hidden="true" />
      </span>
      <div>
        <h2 className={styles.title}>{t("quiz.daily.title")}</h2>
        <p className={styles.sub}>{t(done ? "quiz.daily.done" : "quiz.daily.sub")}</p>
      </div>
    </header>
  );
}

/** The question of the day, answered where it is shown: no page in between. */
export function DailyQuestion({ embedded = false }: { embedded?: boolean }) {
  const { t, i18n } = useTranslation();
  const { data } = useQuizDaily();
  const answer = useQuizDailyAnswer();
  const [picked, setPicked] = useState<number | null>(null);
  const [fresh, setFresh] = useState(false);

  if (!data?.question) return null;
  const { question, answer: given, week } = data;
  if (given && !fresh) {
    return embedded ? (
      <DailyRecap question={question} given={given} week={week} />
    ) : (
      <Done week={week} correct={given.correct} />
    );
  }
  const prompt = pickLang(i18n.language, question.content_it, question.content_en).prompt;

  return (
    <section
      className={`${styles.card} ${embedded ? styles.embedded : ""}`}
      aria-label={t("quiz.daily.title")}
    >
      {!embedded && <Head done={!!given} />}
      {question.figure && <TacticFigure figure={question.figure} />}
      <p className={styles.prompt}>{prompt}</p>
      <Options
        question={question}
        given={given}
        picked={picked}
        pending={answer.isPending}
        onPick={(choice) => {
          setPicked(choice);
          setFresh(true);
          answer.mutate(choice);
        }}
      />
      {answer.isError && (
        <p className="sf-form__error" role="alert">
          {t("quiz.answerError")}
        </p>
      )}
      {given && <Verdict given={given} />}
      {given && (
        <footer className={styles.foot}>
          <DailyWeek week={week} />
          <Link to="/quiz" className="sf-btn sf-btn--primary">
            {t("quiz.daily.toQuiz")}
          </Link>
        </footer>
      )}
    </section>
  );
}
