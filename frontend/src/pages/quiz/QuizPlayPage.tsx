import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Flame, X } from "lucide-react";
import type { QuizRoundQuestion, UUID } from "@/types";
import { useQuizAnswer, useQuizOverview, useQuizRound } from "@/hooks/useQuiz";
import { BuoyCourse } from "@/components/quiz/BuoyCourse";
import { QuestionBoard } from "@/components/quiz/QuestionBoard";
import { pickLang, QUIZ_ICONS } from "@/components/quiz/labels";
import { Emblem } from "@/components/game/Emblem";
import { Button, ICON_BTN } from "@/components/ui/Button";
import { Spinner } from "@/components/ui/Spinner";
import { EmptyState } from "@/components/ui/EmptyState";
import styles from "./Quiz.module.css";

export function QuizPlayPage() {
  const { topicId } = useParams();
  const topic = topicId && topicId !== "all" ? topicId : null;
  const [run, setRun] = useState(0);
  // Keyed so a new round starts from a clean slate.
  const again = () => setRun(run + 1);
  return <Round key={`${topic}-${run}`} topicId={topic} run={run} onAgain={again} />;
}

function Round({
  topicId,
  run,
  onAgain,
}: {
  topicId: UUID | null;
  run: number;
  onAgain: () => void;
}) {
  const { t } = useTranslation();
  const { data, isLoading, isError, refetch } = useQuizRound(topicId, run);
  const overview = useQuizOverview();
  // Tiers as they stood before the first answer, to announce the ones gained.
  const [before, setBefore] = useState<Map<UUID, number> | null>(null);
  const [results, setResults] = useState<boolean[]>([]);
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (!before && overview.data) {
      setBefore(new Map(overview.data.topics.map((tp) => [tp.id, tp.tier])));
    }
  }, [before, overview.data]);

  if (isLoading) return <Spinner />;
  if (isError || !data || data.length === 0) {
    return (
      <div className={styles.page}>
        <EmptyState>{t(isError ? "quiz.roundError" : "quiz.empty")}</EmptyState>
        {isError && <Button onClick={() => refetch()}>{t("common.retry")}</Button>}
        <Link to="/quiz" className="sf-btn sf-btn--ghost">
          {t("quiz.toTopics")}
        </Link>
      </div>
    );
  }

  const question = data[index];
  let combo = 0;
  while (combo < results.length && results[results.length - 1 - combo]) combo++;

  return (
    <div className={`${styles.page} ${styles.play}`}>
      <div className={styles.bar}>
        <Link to="/quiz" className={ICON_BTN} aria-label={t("quiz.leave")}>
          <X size={18} aria-hidden="true" />
        </Link>
        <span className={styles.count}>
          {question ? t("quiz.questionOf", { n: index + 1, total: data.length }) : ""}
        </span>
        <span className={styles.combo} aria-live="polite">
          {combo >= 2 && (
            <>
              <Flame size={16} aria-hidden="true" />
              {t("quiz.combo", { count: combo })}
            </>
          )}
        </span>
      </div>
      <BuoyCourse total={data.length} results={results} at={index} label={t("quiz.course")} />

      {question ? (
        <Question
          key={question.id}
          question={question}
          last={index === data.length - 1}
          onVerdict={(correct) => setResults((r) => [...r, correct])}
          onNext={() => setIndex(index + 1)}
        />
      ) : (
        <Result
          results={results}
          before={before}
          questions={data}
          onAgain={onAgain}
        />
      )}
    </div>
  );
}

function Question({
  question,
  last,
  onVerdict,
  onNext,
}: {
  question: QuizRoundQuestion;
  last: boolean;
  onVerdict: (correct: boolean) => void;
  onNext: () => void;
}) {
  const { t } = useTranslation();
  const answer = useQuizAnswer();
  const [choice, setChoice] = useState<number | null>(null);

  return (
    <QuestionBoard
      it={question.content_it}
      en={question.content_en}
      figure={question.figure}
      choice={choice}
      verdict={answer.data}
      pending={answer.isPending}
      failed={answer.isError}
      onPick={(original) => {
        setChoice(original);
        answer.mutate(
          { question_id: question.id, choice: original },
          { onSuccess: (v) => onVerdict(v.correct) },
        );
      }}
      nextLabel={t(last ? "quiz.finish" : "quiz.next")}
      onNext={onNext}
    />
  );
}

function Result({
  results,
  before,
  questions,
  onAgain,
}: {
  results: boolean[];
  before: Map<UUID, number> | null;
  questions: QuizRoundQuestion[];
  onAgain: () => void;
}) {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const { data, isFetching } = useQuizOverview();
  const correct = results.filter(Boolean).length;
  const played = new Set(questions.map((q) => q.topic_id));
  const topics = data?.topics.filter((tp) => played.has(tp.id)) ?? [];
  const gained = isFetching ? [] : topics.filter((tp) => tp.tier > (before?.get(tp.id) ?? tp.tier));
  const clean = correct === results.length;

  return (
    <div className={styles.result}>
      <h1 className={styles.score}>{t("quiz.score", { correct, total: results.length })}</h1>
      <p className="sf-muted">
        {t(
          clean
            ? "quiz.resultClean"
            : correct * 2 >= results.length
              ? "quiz.resultGood"
              : "quiz.resultRetry",
        )}
      </p>

      {gained.map((tp) => (
        <div key={tp.id} className={styles.gained}>
          <Emblem icon={QUIZ_ICONS[tp.icon]} size={96} pips={tp.tier} />
          <p>
            {t("quiz.tierGained", {
              tier: t(`quiz.tier.${tp.tier}`),
              topic: pickLang(i18n.language, tp.title_it, tp.title_en),
            })}
          </p>
        </div>
      ))}

      <ul className={styles.resultTopics}>
        {topics.map((tp) => (
          <li key={tp.id}>
            <span>{pickLang(i18n.language, tp.title_it, tp.title_en)}</span>
            <span className="sf-muted">
              {t("quiz.topicProgress", { learned: tp.learned, total: tp.total })}
            </span>
            <span className={styles.meter} aria-hidden="true">
              <span style={{ transform: `scaleX(${tp.learned / tp.total})` }} />
            </span>
          </li>
        ))}
      </ul>

      <button type="button" className={`sf-btn sf-btn--primary ${styles.big}`} onClick={onAgain}>
        {t("quiz.again")}
      </button>
      <button type="button" className="sf-btn sf-btn--ghost" onClick={() => navigate("/quiz")}>
        {t("quiz.toTopics")}
      </button>
    </div>
  );
}
