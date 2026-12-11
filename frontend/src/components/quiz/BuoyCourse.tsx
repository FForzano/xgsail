import type { CSSProperties } from "react";
import { Check, X } from "lucide-react";
import styles from "./BuoyCourse.module.css";

/** The round drawn as a leg: one buoy per question, the boat at the one being
 * sailed. `results` holds the answers so far; `at === results.length` puts the
 * boat on the next mark. */
export function BuoyCourse({
  total,
  results,
  at,
  label,
}: {
  total: number;
  results: boolean[];
  at: number;
  label: string;
}) {
  return (
    <div
      className={styles.course}
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={total}
      aria-valuenow={results.length}
      aria-valuetext={`${results.length}/${total}`}
      style={{ "--total": total, "--at": Math.min(at, total - 1) } as CSSProperties}
    >
      <span className={styles.boat} aria-hidden="true">
        <svg viewBox="0 0 24 24">
          <path d="M12.5 2v14h7z" />
          <path d="M10.8 6 4.5 16h6.3z" opacity="0.65" />
          <path d="M2 18h20l-3.2 4H5.6z" />
        </svg>
      </span>
      {Array.from({ length: total }, (_, i) => {
        const result = results[i];
        const state = result === undefined ? "" : result ? styles.right : styles.wrong;
        return (
          <span key={i} className={styles.mark} aria-hidden="true">
            <span className={`${styles.buoy} ${state} ${i === at ? styles.next : ""}`}>
              {result === true && <Check size={11} strokeWidth={3.5} />}
              {result === false && <X size={11} strokeWidth={3.5} />}
            </span>
          </span>
        );
      })}
    </div>
  );
}
