import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Sun } from "lucide-react";
import { useQuizDaily } from "@/hooks/useQuiz";
import { DailyWeek } from "@/components/quiz/DailyWeek";
import styles from "./DailyCard.module.css";

/** The question of the day on the quiz hub: a prompt to answer, then, once
 * answered, the week so far. Silent when there is no question today. */
export function DailyCard() {
  const { t } = useTranslation();
  const { data } = useQuizDaily();
  if (!data?.question) return null;
  const done = !!data.answer;

  return (
    <section className={styles.card} aria-labelledby="quiz-daily-title">
      <Sun size={28} strokeWidth={1.7} className={styles.icon} aria-hidden="true" />
      <div className={styles.body}>
        <h2 id="quiz-daily-title" className={styles.title}>
          {t("quiz.daily.title")}
        </h2>
        <p className={styles.hint}>{t(done ? "quiz.daily.done" : "quiz.daily.hint")}</p>
        <DailyWeek week={data.week} />
      </div>
      <Link to="/quiz/daily" className={`sf-btn ${done ? "sf-btn--ghost" : "sf-btn--primary"}`}>
        {t(done ? "quiz.daily.review" : "quiz.daily.answer")}
      </Link>
    </section>
  );
}
