import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Check, X } from "lucide-react";
import { DailyWeek } from "@/components/quiz/DailyWeek";
import { pickLang } from "@/components/quiz/labels";
import type { QuizDaily } from "@/types";
import styles from "./DailyRecap.module.css";

type Asked = NonNullable<QuizDaily["question"]>;
type Given = NonNullable<QuizDaily["answer"]>;

/** What an answered day looks like when it is opened again: the outcome and
 * the explanation, not the question and its buttons a second time. */
export function DailyRecap({
  question,
  given,
  week,
}: {
  question: Asked;
  given: Given;
  week: QuizDaily["week"];
}) {
  const { t, i18n } = useTranslation();
  const content = pickLang(i18n.language, question.content_it, question.content_en);
  const why = pickLang(i18n.language, given.explanation_it, given.explanation_en);
  const tone = given.correct ? styles.right : styles.wrong;

  return (
    <section className={styles.recap} aria-label={t("quiz.daily.title")}>
      <header className={styles.head}>
        <span className={`${styles.badge} ${tone}`}>
          {given.correct ? (
            <Check size={22} strokeWidth={3} aria-hidden="true" />
          ) : (
            <X size={22} strokeWidth={3} aria-hidden="true" />
          )}
        </span>
        <div>
          <h2 className={styles.verdict}>{t(given.correct ? "quiz.correct" : "quiz.incorrect")}</h2>
          <p className={styles.sub}>{t("quiz.daily.tomorrow")}</p>
        </div>
      </header>

      <p className={styles.asked}>{content.prompt}</p>

      <dl className={styles.answers}>
        <div className={`${styles.answer} ${styles.right}`}>
          <dt>{t("quiz.daily.rightAnswer")}</dt>
          <dd>{content.options[given.correct_index]}</dd>
        </div>
        {!given.correct && (
          <div className={styles.answer}>
            <dt>{t("quiz.daily.yourAnswer")}</dt>
            <dd>{content.options[given.choice]}</dd>
          </div>
        )}
      </dl>

      <p className={styles.why}>{why}</p>
      {given.source_ref && <p className={styles.source}>{given.source_ref}</p>}

      <footer className={styles.foot}>
        <DailyWeek week={week} />
        <Link to="/quiz" className="sf-btn sf-btn--primary">
          {t("quiz.daily.toQuiz")}
        </Link>
      </footer>
    </section>
  );
}
