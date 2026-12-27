import { useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { ChevronRight } from "lucide-react";
import { useQuizOverview } from "@/hooks/useQuiz";
import { useCapabilities } from "@/hooks/useCapabilities";
import { DailyQuestion } from "@/components/quiz/DailyQuestion";
import { dailyPopupEnabled, setDailyPopupEnabled } from "@/components/quiz/dailyPopupPref";
import { Emblem } from "@/components/game/Emblem";
import { QUIZ_ICONS, pickLang } from "@/components/quiz/labels";
import { BackLink } from "@/components/ui/BackLink";
import { Section } from "@/components/ui/Section";
import { Spinner } from "@/components/ui/Spinner";
import { EmptyState } from "@/components/ui/EmptyState";
import { Button } from "@/components/ui/Button";
import type { QuizTopic } from "@/types";
import styles from "./Quiz.module.css";

function HubHead() {
  const { t } = useTranslation();
  const { isSuperadmin } = useCapabilities();
  return (
    <div className={styles.head}>
      <BackLink to="/diario/progressi" label={t("quiz.back")} />
      <h1 className="sf-page-title">{t("quiz.title")}</h1>
      {isSuperadmin && (
        <Link to="/admin/quiz" className="sf-btn sf-btn--ghost sf-btn--sm">
          {t("quiz.manage")}
        </Link>
      )}
    </div>
  );
}

export function QuizHubPage() {
  const { t } = useTranslation();
  const { data, isLoading, isError, refetch } = useQuizOverview();

  if (isLoading) return <Spinner />;
  if (isError || !data) {
    return (
      <div className={styles.page}>
        <EmptyState>{t("common.loadError")}</EmptyState>
        <Button variant="ghost" onClick={() => refetch()}>
          {t("common.retry")}
        </Button>
      </div>
    );
  }

  const { topics } = data;

  return (
    <div className={styles.page}>
      <HubHead />

      <DailyQuestion />
      <DailyPopupToggle />

      {topics.length === 0 ? (
        <EmptyState>{t("quiz.empty")}</EmptyState>
      ) : (
        <>
          <NextRound topics={topics} />

          <Section title={t("quiz.topics")}>
            <ul className={styles.topics}>
              {topics.map((topic) => (
                <TopicRow key={topic.id} topic={topic} />
              ))}
            </ul>
          </Section>
        </>
      )}
    </div>
  );
}

function DailyPopupToggle() {
  const { t } = useTranslation();
  const [on, setOn] = useState(dailyPopupEnabled);

  return (
    <label className="sf-check">
      <input
        type="checkbox"
        checked={on}
        onChange={(e) => {
          setDailyPopupEnabled(e.target.checked);
          setOn(e.target.checked);
        }}
      />
      <span>{t("quiz.daily.popup")}</span>
    </label>
  );
}

function NextRound({ topics }: { topics: QuizTopic[] }) {
  const { t } = useTranslation();
  const sum = (key: "total" | "learned" | "to_review") =>
    topics.reduce((n, topic) => n + topic[key], 0);
  const review = sum("to_review");

  return (
    <div className={styles.next}>
      <p className={styles.nextCount}>
        <strong>{sum("learned")}</strong> {t("quiz.learnedOf", { total: sum("total") })}
      </p>
      <p className={styles.nextNote}>
        {review > 0 ? t("quiz.toReview", { count: review }) : t("quiz.mixedHint")}
      </p>
      <Link to="/quiz/all" className={`sf-btn sf-btn--primary ${styles.big}`}>
        {t("quiz.start")}
      </Link>
    </div>
  );
}

function TopicRow({ topic }: { topic: QuizTopic }) {
  const { t, i18n } = useTranslation();
  const description = pickLang(i18n.language, topic.description_it, topic.description_en);

  return (
    <li>
      <Link to={`/quiz/${topic.id}`} className={styles.topic}>
        <Emblem
          icon={QUIZ_ICONS[topic.icon]}
          size={56}
          earned={topic.tier > 0}
          pips={topic.tier || undefined}
          progress={topic.learned / topic.total}
        />
        <span className={styles.topicText}>
          <span className={styles.topicName}>
            {pickLang(i18n.language, topic.title_it, topic.title_en)}
          </span>
          {description && <span className={styles.topicHint}>{description}</span>}
          <span className={styles.topicHint}>
            {t("quiz.topicProgress", { learned: topic.learned, total: topic.total })}
            {topic.tier > 0 && ` · ${t(`quiz.tier.${topic.tier}`)}`}
          </span>
        </span>
        <ChevronRight size={18} className={styles.chevron} aria-hidden="true" />
      </Link>
    </li>
  );
}
