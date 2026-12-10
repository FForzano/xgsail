import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import type { GameMedal } from "@/types";
import { fmtDate } from "@/utils/format";
import { Emblem, unlockIcon } from "./Emblem";
import styles from "./MedalShelf.module.css";

export function MedalShelf({ medals }: { medals: GameMedal[] }) {
  const { t } = useTranslation();
  // Earned first, then the closest ones: what is within reach reads before what is far.
  const sorted = [...medals].sort(
    (a, b) =>
      Number(!a.unlocked_at) - Number(!b.unlocked_at) ||
      b.current / b.target - a.current / a.target,
  );

  return (
    <ul className={styles.shelf}>
      {sorted.map((medal) => {
        const body = (
          <>
            <Emblem icon={unlockIcon(medal.id, 0)} earned={!!medal.unlocked_at} size={60} />
            <span className={styles.name}>{t(`game.medals.${medal.id}`)}</span>
            <span className={styles.meta}>
              {medal.unlocked_at
                ? fmtDate(medal.unlocked_at)
                : `${medal.current}/${medal.target}`}
            </span>
          </>
        );
        return (
          <li key={medal.id}>
            {medal.session_id && medal.activity_id ? (
              <Link
                to={`/diario/activities/${medal.activity_id}/barche/${medal.session_id}`}
                className={styles.medal}
              >
                {body}
              </Link>
            ) : (
              <span className={styles.medal}>{body}</span>
            )}
          </li>
        );
      })}
    </ul>
  );
}
