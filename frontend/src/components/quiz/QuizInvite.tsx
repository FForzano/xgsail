import { useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Compass, Sun, X } from "lucide-react";
import { useQuizDaily, useQuizOverview } from "@/hooks/useQuiz";
import { ICON_BTN } from "@/components/ui/Button";
import styles from "./QuizInvite.module.css";

const HIDDEN_KEY = "sf_quiz_invite_hidden_until";
const HIDE_DAYS = 7;

function InviteCopy({ dailyOpen, review }: { dailyOpen: boolean; review: number }) {
  const { t } = useTranslation();
  const Icon = dailyOpen ? Sun : Compass;
  const hint = dailyOpen
    ? t("quiz.daily.invite")
    : review > 0
      ? t("quiz.toReview", { count: review })
      : t("quiz.invite.hint");
  return (
    <>
      <Icon
        size={28}
        strokeWidth={1.7}
        className={styles.icon}
        aria-hidden="true"
      />
      <span className={styles.text}>
        <span className={styles.title}>
          {t(dailyOpen ? "quiz.daily.title" : "quiz.invite.title")}
        </span>
        <span className={styles.hint}>{hint}</span>
      </span>
    </>
  );
}

/** The quiz's only way of asking for attention: one row, never a popup or a
 * badge. An unanswered question of the day takes the row's place; otherwise it
 * offers a round. `dismissible` (the diary feed) also keeps quiet on a day
 * already played, and for a week once closed. */
export function QuizInvite({ dismissible = false }: { dismissible?: boolean }) {
  const { t } = useTranslation();
  const { data } = useQuizOverview();
  const daily = useQuizDaily().data;
  const [hidden, setHidden] = useState(
    () => Date.now() < Number(localStorage.getItem(HIDDEN_KEY) ?? 0),
  );

  const dailyOpen = !!daily?.question && !daily.answer;
  if (!data || (data.topics.length === 0 && !dailyOpen)) return null;
  const playedToday =
    !!data.last_answered_at &&
    new Date(data.last_answered_at).toDateString() === new Date().toDateString();
  if (dismissible && (hidden || (playedToday && !dailyOpen))) return null;

  const review = data.topics.reduce((n, topic) => n + topic.to_review, 0);
  const dismiss = () => {
    localStorage.setItem(HIDDEN_KEY, String(Date.now() + HIDE_DAYS * 86_400_000));
    setHidden(true);
  };

  return (
    <div className={styles.invite}>
      <Link to={dailyOpen ? "/quiz/daily" : "/quiz"} className={styles.link}>
        <InviteCopy dailyOpen={dailyOpen} review={review} />
      </Link>
      {dismissible && (
        <button
          type="button"
          className={ICON_BTN}
          onClick={dismiss}
          aria-label={t("quiz.invite.hide")}
        >
          <X size={16} aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
