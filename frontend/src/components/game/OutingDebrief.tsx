import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import type { TFunction } from "i18next";
import { Check, Circle } from "lucide-react";
import type { GameOuting, UUID } from "@/types";
import { Section } from "@/components/ui/Section";
import { useAuth } from "@/hooks/useAuth";
import { useOutingDebrief } from "@/hooks/useGamification";
import { isDemoId } from "@/demo";
import { unlockIcon } from "./Emblem";
import { fmtMetres, goalText, unlockText } from "./labels";
import styles from "./OutingDebrief.module.css";

function trend(t: TFunction, skill: GameOuting["skills"][number]) {
  if (skill.previous_lost_m === null) return null;
  const diff = skill.previous_lost_m - skill.lost_m;
  const metres = fmtMetres(Math.abs(diff));
  if (Math.abs(diff) < 0.1) return <span className="sf-muted">{t("game.same")}</span>;
  return diff > 0 ? (
    <span className={styles.better}>{t("game.better", { metres })}</span>
  ) : (
    <span className={styles.worse}>{t("game.worse", { metres })}</span>
  );
}

function Earned({ data }: { data: GameOuting }) {
  const { t } = useTranslation();
  if (!data.counted) return <p className="sf-muted">{t("game.tooShort")}</p>;
  const parts = [
    ["game.xpPresence", data.xp_presence],
    ["game.xpGoal", data.xp_goal],
    ["game.xpRecord", data.xp_record],
  ] as const;
  return (
    <div className={styles.xp}>
      <strong className={styles.total}>{t("game.xpEarned", { xp: data.xp })}</strong>
      <ul className={styles.parts}>
        {parts
          .filter(([, xp]) => xp > 0)
          .map(([key, xp]) => (
            <li key={key} className="sf-badge">
              {t(key)} {xp}
            </li>
          ))}
        {data.xp_streak > 0 && (
          <li className="sf-badge">
            {t("game.xpStreak", { weeks: data.streak_weeks })} {data.xp_streak}
          </li>
        )}
      </ul>
    </div>
  );
}

function GoalOutcome({ data }: { data: GameOuting }) {
  const { t } = useTranslation();
  if (!data.goal || !data.counted) return null;
  const Icon = data.goal_met ? Check : Circle;
  return (
    <div className={`${styles.goal} ${data.goal_met ? styles.met : ""}`}>
      <Icon size={18} aria-hidden="true" />
      <div>
        <strong>{data.goal_met ? t("game.goalMet") : t("game.goalMissed")}</strong>
        <p>{goalText(t, data.goal)}</p>
      </div>
    </div>
  );
}

function NextGoal({ data }: { data: GameOuting }) {
  const { t } = useTranslation();
  const { goal, next_goal: next } = data;
  if (!next) return null;
  const repeated =
    data.goal_met && goal?.hull === next.hull && goalText(t, goal) === goalText(t, next);
  return (
    <p className={styles.next}>
      <strong>{t("game.nextTitle")}:</strong>{" "}
      {repeated ? t("game.sameGoal") : goalText(t, next)}
    </p>
  );
}

function SkillResults({ skills }: { skills: GameOuting["skills"] }) {
  const { t } = useTranslation();
  if (!skills.length) return null;
  return (
    <ul className={styles.skills}>
      {skills.map((skill) => (
        <li key={`${skill.key}:${skill.hull}`}>
          <span className={styles.skillName}>{t(`game.skills.${skill.key}`)}</span>
          <span className={styles.lost}>
            {t("game.median", { metres: fmtMetres(skill.lost_m) })}
          </span>
          <span className={styles.detail}>
            <span className="sf-muted">{t("game.maneuvers", { count: skill.maneuvers })}</span>
            {trend(t, skill)}
          </span>
        </li>
      ))}
    </ul>
  );
}

function Unlocks({ unlocks }: { unlocks: GameOuting["unlocked"] }) {
  const { t } = useTranslation();
  // Every skill level below the one reached is unlocked with it; show the top one.
  const top = unlocks.filter((u) => !unlocks.some((o) => o.id === u.id && o.tier > u.tier));
  if (!top.length) return null;
  return (
    <ul className={styles.unlocked}>
      {top.map((unlock) => {
        const Icon = unlockIcon(unlock.id, unlock.tier);
        return (
          <li key={unlock.id}>
            <Icon size={15} aria-hidden="true" />
            {unlockText(t, unlock)}
          </li>
        );
      })}
    </ul>
  );
}

export function OutingDebrief({ sessionId }: { sessionId: UUID }) {
  const { t } = useTranslation();
  const { user } = useAuth();
  const { data } = useOutingDebrief(sessionId, !!user && !isDemoId(sessionId));
  if (!data) return null;

  return (
    <Section
      title={t("game.debriefTitle")}
      actions={<Link to="/diario/progressi">{t("game.openProgress")}</Link>}
    >
      <div className={styles.debrief}>
        <Earned data={data} />
        {data.sessions > 1 && (
          <p className="sf-muted">{t("game.wholeDay", { count: data.sessions })}</p>
        )}
        <GoalOutcome data={data} />
        <SkillResults skills={data.skills} />
        <Unlocks unlocks={data.unlocked} />
        <NextGoal data={data} />
      </div>
    </Section>
  );
}
