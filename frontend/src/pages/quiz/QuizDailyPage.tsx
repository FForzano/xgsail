import { useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { X } from "lucide-react";
import { useQuizDaily, useQuizDailyAnswer } from "@/hooks/useQuiz";
import { DailyRecap } from "@/components/quiz/DailyRecap";
import { DailyWeek } from "@/components/quiz/DailyWeek";
import { QuestionBoard } from "@/components/quiz/QuestionBoard";
import { Button, ICON_BTN } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { Spinner } from "@/components/ui/Spinner";
import styles from "./Quiz.module.css";

function Unavailable({
  failed,
  onRetry,
}: {
  failed: boolean;
  onRetry: () => void;
}) {
  const { t } = useTranslation();
  return (
    <div className={styles.page}>
      <EmptyState>
        {t(failed ? "quiz.roundError" : "quiz.daily.none")}
      </EmptyState>
      {failed && <Button onClick={onRetry}>{t("common.retry")}</Button>}
      <Link to="/quiz" className="sf-btn sf-btn--ghost">
        {t("quiz.toTopics")}
      </Link>
    </div>
  );
}

/** One question a day, outside the learning paths: no retry, no score. */
export function QuizDailyPage() {
  const { t } = useTranslation();
  const { data, isLoading, isError, refetch } = useQuizDaily();
  const answer = useQuizDailyAnswer();
  const [picked, setPicked] = useState<number | null>(null);
  const [fresh, setFresh] = useState(false);

  if (isLoading) return <Spinner />;
  if (isError || !data?.question)
    return <Unavailable failed={isError} onRetry={refetch} />;

  const { question, answer: given } = data;
  const recap = given && !fresh;

  return (
    <div className={`${styles.page} ${styles.play}`}>
      <div className={styles.bar}>
        <Link to="/quiz" className={ICON_BTN} aria-label={t("quiz.leave")}>
          <X size={18} aria-hidden="true" />
        </Link>
        <span className={styles.count}>{t("quiz.daily.title")}</span>
      </div>

      {recap && (
        <DailyRecap question={question} given={given} week={data.week} />
      )}
      {!recap && (
        <QuestionBoard
          it={question.content_it}
          en={question.content_en}
          figure={question.figure}
          choice={given?.choice ?? picked}
          verdict={given ?? undefined}
          pending={answer.isPending}
          failed={answer.isError}
          onPick={(choice) => {
            setPicked(choice);
            setFresh(true);
            answer.mutate(choice);
          }}
        />
      )}

      {given && fresh && (
        <div className={styles.dailyEnd}>
          <p className="sf-muted">{t("quiz.daily.tomorrow")}</p>
          <DailyWeek week={data.week} />
          <Link to="/quiz" className={`sf-btn sf-btn--primary ${styles.big}`}>
            {t("quiz.daily.toQuiz")}
          </Link>
        </div>
      )}
    </div>
  );
}
