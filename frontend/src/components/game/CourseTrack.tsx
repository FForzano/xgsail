import type { CSSProperties } from "react";
import { useTranslation } from "react-i18next";
import type { GameGrade } from "@/types";
import { gradeName } from "./labels";
import styles from "./CourseTrack.module.css";

/** The course to the next grade step: the boat sails to where the XP puts it. */
export function CourseTrack({ grade }: { grade: GameGrade }) {
  const { t } = useTranslation();
  const { xp, xp_floor, xp_next, index } = grade;
  const fraction = xp_next ? Math.min(1, (xp - xp_floor) / (xp_next - xp_floor)) : 1;
  const caption = xp_next
    ? t("game.xpToNext", { xp, left: xp_next - xp, grade: gradeName(t, index + 1) })
    : t("game.xpMax", { xp });

  return (
    <div className={styles.course}>
      <div
        className={styles.water}
        role="progressbar"
        aria-label={t("game.courseLabel")}
        aria-valuemin={xp_floor}
        aria-valuemax={xp_next ?? xp}
        aria-valuenow={xp}
        aria-valuetext={caption}
        style={{ "--at": fraction } as CSSProperties}
      >
        <span className={styles.leg} />
        <span className={styles.wake} />
        <span className={styles.buoy} />
        <span className={styles.runner}>
          <svg viewBox="0 0 24 24" className={styles.boat} aria-hidden="true">
            <path d="M12.5 2v14h7z" />
            <path d="M10.8 6 4.5 16h6.3z" opacity="0.65" />
            <path d="M2 18h20l-3.2 4H5.6z" />
          </svg>
        </span>
      </div>
      <p className={styles.caption}>{caption}</p>
    </div>
  );
}
