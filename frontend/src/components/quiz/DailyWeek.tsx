import { useTranslation } from "react-i18next";
import { Check, X } from "lucide-react";
import type { QuizDaily } from "@/types";
import styles from "./DailyWeek.module.css";

/** The last seven days of the question of the day. A day left blank is just
 * blank: there is no streak to lose. */
export function DailyWeek({
  week,
  compact = false,
}: {
  week: QuizDaily["week"];
  compact?: boolean;
}) {
  const { t, i18n } = useTranslation();
  const answered = week.filter((d) => d.correct !== null).length;

  return (
    <ol
      className={`${styles.week} ${compact ? styles.compact : ""}`}
      aria-label={t("quiz.daily.week", { count: answered })}
    >
      {week.map((d, i) => {
        const name = new Date(`${d.day}T12:00:00`).toLocaleDateString(i18n.language, {
          weekday: "narrow",
        });
        const state = d.correct === null ? "" : d.correct ? styles.right : styles.wrong;
        return (
          <li key={d.day} className={i === week.length - 1 ? styles.today : ""}>
            <span className={`${styles.dot} ${state}`}>
              {d.correct === true && (
                <Check size={13} strokeWidth={3.5} aria-label={t("quiz.right")} />
              )}
              {d.correct === false && (
                <X size={13} strokeWidth={3.5} aria-label={t("quiz.incorrect")} />
              )}
            </span>
            <span className={styles.day} aria-hidden="true">
              {name}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
