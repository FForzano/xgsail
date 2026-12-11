import {
  Anchor,
  Award,
  Binoculars,
  CalendarCheck,
  Compass,
  Flag,
  Flame,
  CalendarRange,
  Clock,
  LifeBuoy,
  Map,
  Medal,
  Megaphone,
  Repeat,
  Repeat2,
  Route,
  Sailboat,
  ShipWheel,
  Sparkles,
  Target,
  Trophy,
  Users,
  Waves,
  Wind,
  type LucideIcon,
} from "lucide-react";
import { GRADE_KEYS } from "./labels";
import styles from "./Emblem.module.css";

const GRADE_ICONS: LucideIcon[] = [LifeBuoy, Anchor, Binoculars, Megaphone, ShipWheel, Compass];

const MEDAL_ICONS: Record<string, LucideIcon> = {
  first_outing: Sailboat,
  outings_10: Sailboat,
  outings_50: Sailboat,
  clean_series: Sparkles,
  tacks_50: Repeat2,
  tacks_500: Repeat2,
  miles_100: Route,
  miles_500: Route,
  streak_4: Flame,
  streak_12: CalendarCheck,
  first_record: Trophy,
  first_regatta: Flag,
  outings_100: Medal,
  outings_250: Medal,
  streak_8: Flame,
  seasons_3: CalendarRange,
  gybes_50: Repeat,
  gybes_500: Repeat,
  tacks_2000: Repeat2,
  clean_series_10: Sparkles,
  goals_10: Target,
  goals_50: Target,
  records_10: Trophy,
  miles_1000: Map,
  long_day: Clock,
  big_day: Map,
  strong_wind: Wind,
  all_winds: Wind,
  regattas_10: Flag,
  boats_3: Sailboat,
  boats_10: Sailboat,
  crew_5: Users,
  both_hulls: Anchor,
  goal: Target,
  record: Trophy,
};

export function unlockIcon(id: string, tier: number): LucideIcon {
  if (id === "grade") return GRADE_ICONS[Math.floor(tier / 3)] ?? Award;
  if (id.startsWith("skill:")) return Waves;
  return MEDAL_ICONS[id.split(":")[0]!] ?? Award;
}

export function gradeIcon(index: number): LucideIcon {
  return GRADE_ICONS[Math.min(Math.floor(index / 3), GRADE_ICONS.length - 1)]!;
}

/** A medallion inside a laid-rope ring: brass once earned, an outline before. */
export function Emblem({
  icon: Icon,
  earned = true,
  size = 64,
  pips,
  progress,
}: {
  icon: LucideIcon;
  earned?: boolean;
  size?: number;
  /** 1-3 step marks under a grade. */
  pips?: number;
  /** 0-1, drawn as an arc on a medallion not earned yet. */
  progress?: number;
}) {
  return (
    <span
      className={`${styles.emblem} ${earned ? styles.earned : ""}`}
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      <svg viewBox="0 0 64 64" className={styles.ring}>
        <circle cx="32" cy="32" r="29.5" className={styles.disc} />
        {earned || progress === undefined ? (
          <circle cx="32" cy="32" r="29.5" className={styles.rope} />
        ) : (
          <>
            <circle cx="32" cy="32" r="29.5" className={styles.track} />
            {progress > 0 && (
              <circle
                cx="32"
                cy="32"
                r="29.5"
                className={styles.arc}
                pathLength={100}
                strokeDasharray={`${Math.round(progress * 100)} 100`}
                transform="rotate(-90 32 32)"
              />
            )}
          </>
        )}
        <circle cx="32" cy="32" r="25" className={styles.inner} />
      </svg>
      <Icon className={styles.icon} size={Math.round(size * 0.42)} strokeWidth={1.7} />
      {pips ? (
        <span className={styles.pips}>
          {[1, 2, 3].map((n) => (
            <span key={n} className={n <= pips ? styles.pipOn : styles.pip} />
          ))}
        </span>
      ) : null}
    </span>
  );
}

export function GradeEmblem({ index, size }: { index: number; size?: number }) {
  const grade = Math.min(Math.floor(index / 3), GRADE_KEYS.length - 1);
  return <Emblem icon={GRADE_ICONS[grade]!} pips={(index % 3) + 1} size={size} />;
}
