import { useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Compass, X } from "lucide-react";
import { useQuizOverview } from "@/hooks/useQuiz";
import { ICON_BTN } from "@/components/ui/Button";
import styles from "./QuizInvite.module.css";

const HIDDEN_KEY = "sf_quiz_invite_hidden_until";
const HIDE_DAYS = 7;

function InviteCopy({ review }: { review: number }) {
  const { t } = useTranslation();
  const hint = review > 0 ? t("quiz.toReview", { count: review }) : t("quiz.invite.hint");
  return (
    <>
      <Compass size={28} strokeWidth={1.7} className={styles.icon} aria-hidden="true" />
      <span className={styles.text}>
        <span className={styles.title}>{t("quiz.invite.title")}</span>
        <span className={styles.hint}>{hint}</span>
      </span>
    </>
  );
}

/** An offer of a round: one row, never a popup or a badge. The question of the
 * day has its own card (`DailyQuestion`). `dismissible` (the diary feed) keeps
 * quiet on a day already played, and for a week once closed. */
export function QuizInvite({ dismissible = false }: { dismissible?: boolean }) {
  const { t } = useTranslation();
  const { data } = useQuizOverview();
  const [hidden, setHidden] = useState(
    () => Date.now() < Number(localStorage.getItem(HIDDEN_KEY) ?? 0),
  );

  if (!data || data.topics.length === 0) return null;
  const playedToday =
    !!data.last_answered_at &&
    new Date(data.last_answered_at).toDateString() === new Date().toDateString();
  if (dismissible && (hidden || playedToday)) return null;

  const review = data.topics.reduce((n, topic) => n + topic.to_review, 0);
  const dismiss = () => {
    localStorage.setItem(HIDDEN_KEY, String(Date.now() + HIDE_DAYS * 86_400_000));
    setHidden(true);
  };

  return (
    <div className={styles.invite}>
      <Link to="/quiz" className={styles.link}>
        <InviteCopy review={review} />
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
