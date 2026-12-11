import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Target, Waves } from "lucide-react";
import type { Gamification } from "@/types";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { Section } from "@/components/ui/Section";
import { Spinner } from "@/components/ui/Spinner";
import { useGamification } from "@/hooks/useGamification";
import { CourseTrack } from "./CourseTrack";
import { GradeEmblem } from "./Emblem";
import { MedalBoard } from "./MedalBoard";
import { SkillList } from "./SkillList";
import { goalText, gradeName } from "./labels";
import styles from "./GamePanel.module.css";

function Pauses({ left }: { left: number }) {
  const { t } = useTranslation();
  return (
    <p className={styles.pauses}>
      {[0, 1].map((i) => (
        <Waves
          key={i}
          size={15}
          aria-hidden="true"
          className={i < left ? styles.pauseLeft : styles.pauseUsed}
        />
      ))}
      {left ? t("game.pauses", { count: left }) : t("game.noPauses")}
    </p>
  );
}

function Streak({ streak }: { streak: Gamification["streak"] }) {
  const { t } = useTranslation();
  return (
    <Section title={t("game.streakTitle")}>
      <div className={styles.streak}>
        <p className={styles.weeks}>
          <strong>{streak.weeks}</strong> {t("game.streak", { count: streak.weeks })}
        </p>
        <div className={styles.streakNotes}>
          <p>{streak.out_this_week ? t("game.outThisWeek") : t("game.notYet")}</p>
          {streak.next_bonus > 0 && (
            <p>
              {t(streak.out_this_week ? "game.bonusNextWeek" : "game.bonusThisWeek", {
                xp: streak.next_bonus,
              })}
            </p>
          )}
          {streak.weeks > 0 && <Pauses left={streak.pauses_left} />}
        </div>
      </div>
    </Section>
  );
}

function Course({ data }: { data: Gamification }) {
  const { t } = useTranslation();
  const { grade } = data;
  const goal = data.goal ? goalText(t, data.goal) : data.outings ? null : t("game.firstOuting");
  return (
    <section className={styles.course} aria-label={t("game.pageTitle")}>
      <div className={styles.rank}>
        <GradeEmblem index={grade.index} size={76} />
        <h2 className={styles.grade}>{gradeName(t, grade.index)}</h2>
      </div>
      <CourseTrack grade={grade} />
      {goal && (
        <div className={styles.goal}>
          <Target size={18} aria-hidden="true" />
          <div>
            <h3>{t("game.goalTitle")}</h3>
            <p>{goal}</p>
          </div>
        </div>
      )}
      {!data.scorable && data.outings > 0 && (
        <p className={`sf-muted ${styles.note}`}>
          {t("game.setClass")} <Link to="/profilo/barche">{t("game.setClassLink")}</Link>
        </p>
      )}
    </section>
  );
}

function Milestones({ medals }: { medals: Gamification["medals"] }) {
  const { t } = useTranslation();
  const done = medals.filter((m) => m.unlocked_at).length;
  return (
    <Section
      title={t("game.medalsTitle")}
      actions={
        <span className="sf-muted">{t("game.medalCount", { done, total: medals.length })}</span>
      }
    >
      <MedalBoard medals={medals} />
    </Section>
  );
}

/** The sailor's own course, above the yearly volume. It holds its space while
 * loading and fails on its own, never taking the page with it. */
/** `children` sits right under the grade, above the longer boards. */
export function GamePanel({ children }: { children?: ReactNode }) {
  const { t } = useTranslation();
  const { data, isError, refetch } = useGamification();
  if (!data) {
    return (
      <div className={styles.placeholder}>
        {isError ? (
          <>
            <EmptyState>{t("common.loadError")}</EmptyState>
            <Button variant="ghost" onClick={() => void refetch()}>
              {t("common.retry")}
            </Button>
          </>
        ) : (
          <Spinner />
        )}
      </div>
    );
  }

  return (
    <div className={styles.panel}>
      {/* Remounted when the celebration closes, so the boat sails in view. */}
      <Course key={String(data.unseen.length > 0)} data={data} />
      {children}
      {data.outings > 0 && <Streak streak={data.streak} />}
      {data.more_active_than_pct !== null && data.more_active_than_pct > 0 && (
        <p className={`sf-muted ${styles.note}`}>
          {t("game.percentile", { pct: data.more_active_than_pct })}
        </p>
      )}
      <Section title={t("game.skillsTitle")}>
        <SkillList skills={data.skills} />
      </Section>
      <Milestones medals={data.medals} />
    </div>
  );
}
