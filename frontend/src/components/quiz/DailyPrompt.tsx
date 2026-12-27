import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Sun } from "lucide-react";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { DailyQuestion } from "@/components/quiz/DailyQuestion";
import { useQuizDaily } from "@/hooks/useQuiz";
import { dailyPopupEnabled } from "@/components/quiz/dailyPopupPref";
import styles from "./DailyPrompt.module.css";

const OFFERED_KEY = "sf_quiz_daily_offered";

function offeredToday(day: string): boolean {
  try {
    return localStorage.getItem(OFFERED_KEY) === day;
  } catch {
    return true;
  }
}

/** The question of the day, kept behind a small sun button (dotted while
 * unanswered): never a permanent block of the diary. Only who opted in gets it
 * opened once a day; closing the sheet then lasts until tomorrow. */
export function DailyPrompt() {
  const { t } = useTranslation();
  const { data } = useQuizDaily();
  const [open, setOpen] = useState(false);
  const day = data?.day;
  const pending = !!data?.question && !data.answer;

  useEffect(() => {
    if (!day || !pending || !dailyPopupEnabled() || offeredToday(day)) return;
    try {
      localStorage.setItem(OFFERED_KEY, day);
    } catch {
      return;
    }
    setOpen(true);
  }, [day, pending]);

  if (!data?.question) return null;
  return (
    <>
      <button
        type="button"
        className={`sf-btn sf-btn--ghost sf-btn--sm ${styles.trigger}`}
        aria-label={t("quiz.daily.title")}
        onClick={() => setOpen(true)}
      >
        <Sun size={16} aria-hidden="true" />
        {pending && <span className={styles.dot} aria-hidden="true" />}
      </button>
      <BottomSheet open={open} onClose={() => setOpen(false)} title={t("quiz.daily.title")}>
        <DailyQuestion embedded />
      </BottomSheet>
    </>
  );
}
