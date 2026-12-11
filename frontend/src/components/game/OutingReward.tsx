import { useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import type { TFunction } from "i18next";
import { Check, ChevronRight, Circle } from "lucide-react";
import type { GameOuting, UUID } from "@/types";
import { Sheet } from "@/components/ui/Sheet";
import { useAuth } from "@/hooks/useAuth";
import { useOutingDebrief } from "@/hooks/useGamification";
import { isDemoId } from "@/demo";
import { Emblem, unlockIcon } from "./Emblem";
import { goalText, unlockText } from "./labels";
import styles from "./OutingReward.module.css";

function trend(t: TFunction, skill: GameOuting["skills"][number]) {
  if (skill.previous_score === null) return null;
  const diff = skill.score - skill.previous_score;
  const points = Math.abs(diff);
  if (!diff) return <span className="sf-muted">{t("game.same")}</span>;
  return diff > 0 ? (
    <span className={styles.better}>{t("game.better", { points })}</span>
  ) : (
    <span className={styles.worse}>{t("game.worse", { points })}</span>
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
  const repeated = goal?.hull === next.hull && goalText(t, goal) === goalText(t, next);
  // An open goal that carries over is already spelled out above.
  if (repeated && data.counted && !data.goal_met) return null;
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
            {t("game.median", { kept: skill.kept_pct, seconds: skill.seconds })}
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

/** Every skill level below the one reached is unlocked with it; show the top one. */
const topUnlocks = (unlocks: GameOuting["unlocked"]) =>
  unlocks.filter((u) => !unlocks.some((o) => o.id === u.id && o.tier > u.tier));

function Unlocks({ unlocks }: { unlocks: GameOuting["unlocked"] }) {
  const { t } = useTranslation();
  const top = topUnlocks(unlocks);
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

/** The one line that says how the outing went, before opening it. */
function headline(t: TFunction, data: GameOuting) {
  if (!data.counted) return t("game.tooShort");
  if (data.goal) return data.goal_met ? t("game.goalMet") : t("game.goalMissed");
  return data.xp_record ? t("game.xpRecord") : t("game.xpPresence");
}

function Strip({ data, onOpen }: { data: GameOuting; onOpen: () => void }) {
  const { t } = useTranslation();
  const top = topUnlocks(data.unlocked);
  return (
    <button
      type="button"
      className={`${styles.strip} ${data.counted ? styles.counted : ""}`}
      onClick={onOpen}
    >
      {data.counted && (
        <strong className={styles.total}>{t("game.xpEarned", { xp: data.xp })}</strong>
      )}
      <span className={styles.summary}>
        <span className={data.counted && data.goal_met ? styles.met : undefined}>
          {headline(t, data)}
        </span>
        <span className={styles.hint}>
          {top.length ? t("game.unlockCount", { count: top.length }) : t("game.debriefTitle")}
        </span>
      </span>
      <span className={styles.medals} aria-hidden="true">
        {top.slice(0, 3).map((u) => (
          <Emblem key={u.id} icon={unlockIcon(u.id, u.tier)} size={40} />
        ))}
      </span>
      <ChevronRight size={18} aria-hidden="true" />
    </button>
  );
}

function Detail({ data }: { data: GameOuting }) {
  const { t } = useTranslation();
  return (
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
  );
}

/** What the outing was worth to the viewer: one strip on the session, the whole
 * debrief a tap away. */
export function OutingReward({ sessionId }: { sessionId: UUID }) {
  const { t } = useTranslation();
  const { user } = useAuth();
  const { data } = useOutingDebrief(sessionId, !!user && !isDemoId(sessionId));
  const [open, setOpen] = useState(false);
  if (!data) return null;

  return (
    <>
      <Strip data={data} onOpen={() => setOpen(true)} />
      {open && (
        <Sheet
          title={t("game.debriefTitle")}
          onClose={() => setOpen(false)}
          footer={
            <Link to="/diario/progressi" className="sf-btn">
              {t("game.openProgress")}
            </Link>
          }
        >
          <Detail data={data} />
        </Sheet>
      )}
    </>
  );
}
