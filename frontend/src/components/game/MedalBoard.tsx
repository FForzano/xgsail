import { useRef, useState } from "react";
import type { CSSProperties, UIEvent } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Footprints, Repeat2, Route, Sparkle, type LucideIcon } from "lucide-react";
import type { GameMedal } from "@/types";
import { fmtDate } from "@/utils/format";
import { Emblem, unlockIcon } from "./Emblem";
import styles from "./MedalBoard.module.css";

const GROUPS: Record<string, { icon: LucideIcon; ids: string[] }> = {
  habit: {
    icon: Footprints,
    ids: [
      "first_outing", "outings_10", "outings_50", "outings_100", "outings_250",
      "streak_4", "streak_8", "streak_12", "seasons_3",
    ],
  },
  craft: {
    icon: Repeat2,
    ids: [
      "tacks_50", "tacks_500", "tacks_2000", "gybes_50", "gybes_500",
      "clean_series", "clean_series_10", "goals_10", "goals_50", "first_record", "records_10",
    ],
  },
  distance: { icon: Route, ids: ["miles_100", "miles_500", "miles_1000", "big_day", "long_day"] },
  experience: {
    icon: Sparkle,
    ids: [
      "strong_wind", "all_winds", "first_regatta", "regattas_10",
      "boats_3", "boats_10", "crew_5", "both_hulls",
    ],
  },
};

/** Two rows of four; the rest sit behind "see all". */
const SHOWN = 8;
const GAP_PX = 12;

const share = (m: GameMedal) => Math.min(1, m.current / m.target);

/** Earned first, in their natural progression; then the closest ones. */
function ordered(medals: GameMedal[], ids: string[]) {
  const rank = (m: GameMedal) => (m.unlocked_at ? 2 - ids.indexOf(m.id) / 100 : share(m));
  return [...medals].sort((a, b) => rank(b) - rank(a));
}

/** Medals by theme. A medal this build does not know yet joins the last group. */
function grouped(medals: GameMedal[]) {
  const names = Object.keys(GROUPS);
  const groupOf = (id: string) =>
    names.find((name) => GROUPS[name]!.ids.includes(id)) ?? names[names.length - 1]!;
  return names
    .map((name) => {
      const list = ordered(
        medals.filter((m) => groupOf(m.id) === name),
        GROUPS[name]!.ids,
      );
      return {
        name,
        icon: GROUPS[name]!.icon,
        medals: list,
        done: list.filter((m) => m.unlocked_at).length,
        next: list.find((m) => !m.unlocked_at),
      };
    })
    .filter((group) => group.medals.length);
}

type Group = ReturnType<typeof grouped>[number];

function MedalLink({
  medal,
  className,
  children,
}: {
  medal: GameMedal;
  className: string | undefined;
  children: React.ReactNode;
}) {
  return medal.session_id && medal.activity_id ? (
    <Link
      to={`/diario/activities/${medal.activity_id}/barche/${medal.session_id}`}
      className={className}
    >
      {children}
    </Link>
  ) : (
    <span className={className}>{children}</span>
  );
}

function MedalEmblem({ medal, size }: { medal: GameMedal; size: number }) {
  return (
    <Emblem
      icon={unlockIcon(medal.id, 0)}
      earned={!!medal.unlocked_at}
      progress={share(medal)}
      size={size}
    />
  );
}

function Panel({
  group,
  expanded,
  onExpand,
}: {
  group: Group;
  expanded: boolean;
  onExpand: () => void;
}) {
  const { t } = useTranslation();
  const { next } = group;
  const rest = group.medals.filter((m) => m !== next);
  const hidden = expanded ? 0 : Math.max(0, rest.length - SHOWN);

  return (
    <section className={styles.panel} aria-label={t(`game.medalGroups.${group.name}`)}>
      {next ? (
        <div className={styles.next}>
          <MedalEmblem medal={next} size={72} />
          <div>
            <p className={styles.nextHint}>{t("game.medalNext")}</p>
            <h3 className={styles.nextName}>{t(`game.medals.${next.id}`)}</h3>
            <p className={styles.nextCount}>
              {t("game.medalProgress", { current: next.current, target: next.target })}
            </p>
          </div>
        </div>
      ) : (
        <p className={styles.complete}>{t("game.medalGroupDone")}</p>
      )}
      <ul className={styles.grid}>
        {rest.slice(0, rest.length - hidden).map((medal) => (
          <li key={medal.id}>
            <MedalLink medal={medal} className={styles.medal}>
              <MedalEmblem medal={medal} size={56} />
              <span className={medal.unlocked_at ? styles.name : styles.nameLocked}>
                {t(`game.medals.${medal.id}`)}
              </span>
              <span className={styles.meta}>
                {medal.unlocked_at
                  ? fmtDate(medal.unlocked_at)
                  : `${medal.current}/${medal.target}`}
              </span>
            </MedalLink>
          </li>
        ))}
      </ul>
      {hidden > 0 && (
        <button type="button" className={styles.more} onClick={onExpand}>
          {t("game.medalMore", { count: hidden })}
        </button>
      )}
    </section>
  );
}

function Picker({
  groups,
  current,
  onPick,
}: {
  groups: Group[];
  current: number;
  onPick: (index: number) => void;
}) {
  const { t } = useTranslation();
  return (
    <div className={styles.picker}>
      {groups.map(({ name, icon: Icon, done, medals }, i) => (
        <button
          key={name}
          type="button"
          className={`${styles.pick} ${i === current ? styles.pickOn : ""}`}
          aria-pressed={i === current}
          onClick={() => onPick(i)}
        >
          <span className={styles.dial} style={{ "--done": done / medals.length } as CSSProperties}>
            <Icon size={20} aria-hidden="true" />
          </span>
          <span>{t(`game.medalGroupsShort.${name}`)}</span>
          <span className={styles.tally}>
            {done}/{medals.length}
          </span>
        </button>
      ))}
    </div>
  );
}

/** One category at a time, swiped sideways, so the page keeps its height
 * however many medals there are. */
export function MedalBoard({ medals }: { medals: GameMedal[] }) {
  const pager = useRef<HTMLDivElement>(null);
  const [current, setCurrent] = useState(0);
  const [expanded, setExpanded] = useState(false);
  const groups = grouped(medals);

  const show = (index: number) => {
    const el = pager.current;
    if (!el) return;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollTo({ left: index * (el.clientWidth + GAP_PX), behavior: calm ? "auto" : "smooth" });
  };

  const onScroll = (e: UIEvent<HTMLDivElement>) => {
    const index = Math.round(e.currentTarget.scrollLeft / (e.currentTarget.clientWidth + GAP_PX));
    if (index !== current) {
      setCurrent(index);
      setExpanded(false);
    }
  };

  return (
    <div className={styles.board}>
      <Picker groups={groups} current={current} onPick={show} />
      <div ref={pager} className={`${styles.pager} sf-swipe`} onScroll={onScroll}>
        {groups.map((group, i) => (
          <Panel
            key={group.name}
            group={group}
            expanded={expanded && i === current}
            onExpand={() => setExpanded(true)}
          />
        ))}
      </div>
    </div>
  );
}
