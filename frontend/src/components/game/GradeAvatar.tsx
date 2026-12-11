import { Avatar } from "@/components/ui/Avatar";
import { useGamification } from "@/hooks/useGamification";
import type { ImageRef } from "@/types";
import { gradeIcon } from "./Emblem";
import styles from "./GradeAvatar.module.css";

/** Your own avatar: the ring fills toward the next grade step and the corner
 * shows the grade held. Gamification is private, so never use it for others. */
export function GradeAvatar({
  size,
  ...avatar
}: {
  size: number;
  profileImage?: ImageRef | null;
  firstName?: string | null;
  lastName?: string | null;
}) {
  const grade = useGamification().data?.grade;
  const done =
    grade && grade.xp_next ? (grade.xp - grade.xp_floor) / (grade.xp_next - grade.xp_floor) : 1;
  const Icon = grade ? gradeIcon(grade.index) : null;

  return (
    <span className={styles.wrap} style={{ width: size, height: size, fontSize: size * 0.32 }}>
      <svg viewBox="0 0 40 40" className={styles.ring} aria-hidden="true">
        <circle cx="20" cy="20" r="18.5" className={styles.track} />
        {grade && (
          <circle
            cx="20"
            cy="20"
            r="18.5"
            className={styles.progress}
            pathLength={100}
            strokeDasharray={`${Math.round(Math.min(1, done) * 100)} 100`}
          />
        )}
      </svg>
      <Avatar {...avatar} className={styles.face} />
      {Icon && (
        <span className={styles.badge} aria-hidden="true">
          <Icon strokeWidth={2.4} />
        </span>
      )}
    </span>
  );
}
