import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import type { GameMedal } from "@/types";
import { fmtDate } from "@/utils/format";
import { Emblem, unlockIcon } from "./Emblem";
import styles from "./MedalShelf.module.css";

const GROUPS: Record<string, string[]> = {
  habit: [
    "first_outing", "outings_10", "outings_50", "outings_100", "outings_250",
    "streak_4", "streak_8", "streak_12", "seasons_3",
  ],
  craft: [
    "tacks_50", "tacks_500", "tacks_2000", "gybes_50", "gybes_500",
    "clean_series", "clean_series_10", "goals_10", "goals_50", "first_record", "records_10",
  ],
  distance: ["miles_100", "miles_500", "miles_1000", "big_day", "long_day"],
  experience: [
    "strong_wind", "all_winds", "first_regatta", "regattas_10",
    "boats_3", "boats_10", "crew_5", "both_hulls",
  ],
};

/** Earned first, in their natural progression; then the closest ones, so what is
 * within reach reads before what is far. */
function ordered(medals: GameMedal[], ids: string[]) {
  const rank = (m: GameMedal) =>
    m.unlocked_at ? 2 - ids.indexOf(m.id) / 100 : m.current / m.target;
  return [...medals].sort((a, b) => rank(b) - rank(a));
}

/** Medals by theme. A medal this build does not know yet joins the last group. */
function grouped(medals: GameMedal[]) {
  const names = Object.keys(GROUPS);
  const groupOf = (id: string) =>
    names.find((name) => GROUPS[name]!.includes(id)) ?? names[names.length - 1]!;
  return names
    .map((name) => ({
      name,
      medals: ordered(
        medals.filter((m) => groupOf(m.id) === name),
        GROUPS[name]!,
      ),
    }))
    .filter((group) => group.medals.length);
}

function MedalItem({ medal }: { medal: GameMedal }) {
  const { t } = useTranslation();
  const body = (
    <>
      <Emblem icon={unlockIcon(medal.id, 0)} earned={!!medal.unlocked_at} size={60} />
      <span className={styles.name}>{t(`game.medals.${medal.id}`)}</span>
      <span className={styles.meta}>
        {medal.unlocked_at ? fmtDate(medal.unlocked_at) : `${medal.current}/${medal.target}`}
      </span>
    </>
  );
  return medal.session_id && medal.activity_id ? (
    <Link
      to={`/diario/activities/${medal.activity_id}/barche/${medal.session_id}`}
      className={styles.medal}
    >
      {body}
    </Link>
  ) : (
    <span className={styles.medal}>{body}</span>
  );
}

export function MedalShelf({ medals }: { medals: GameMedal[] }) {
  const { t } = useTranslation();
  return (
    <>
      {grouped(medals).map((group) => (
        <div key={group.name} className={styles.group}>
          <h3 className={styles.groupTitle}>
            {t(`game.medalGroups.${group.name}`)}
            <span className="sf-muted">
              {group.medals.filter((m) => m.unlocked_at).length}/{group.medals.length}
            </span>
          </h3>
          <ul className={styles.shelf}>
            {group.medals.map((medal) => (
              <li key={medal.id}>
                <MedalItem medal={medal} />
              </li>
            ))}
          </ul>
        </div>
      ))}
    </>
  );
}
