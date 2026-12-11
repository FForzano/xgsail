import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import type { MyRegattaDay } from "@/types";
import { fmtDateTime } from "@/utils/format";
import { regattaDayLabel } from "@/utils/regattaDay";
import { CardMedia } from "./CardMedia";
import { OutingSummary } from "./OutingSummary";
import styles from "./EventRow.module.css";

const sessionPath = (s: { id: string; activity_id: string }) =>
  `/diario/activities/${s.activity_id}/barche/${s.id}`;

/** A day of racing as the sailor lived it: their own track and numbers. The
 * card opens their analysis; the whole regatta is one step further, from there. */
export function RegattaDayRow({
  day,
  dataTour,
  featured = false,
}: {
  day: MyRegattaDay;
  dataTour?: string;
  featured?: boolean;
}) {
  const { t } = useTranslation();
  const { session, summary, others, regatta } = day;
  const href = sessionPath(session);
  return (
    <article className={styles.card} data-tour={dataTour} data-featured={featured || undefined}>
      <CardMedia
        href={href}
        kind="activity"
        track={session.thumbnail}
        photo={session.cover_photo}
        photoCount={session.photo_count}
      />
      <div className={styles.body}>
        <div className={styles.badges}>
          <span className="sf-badge sf-badge--regatta">{t("diario.regattaDay.badge")}</span>
        </div>
        <Link to={href} className={styles.title}>
          {regatta.name}
        </Link>
        <span className={styles.meta}>
          {regattaDayLabel(t, day)} · {fmtDateTime(session.started_at)}
        </span>
        {summary && <OutingSummary summary={summary} featured={featured} />}
        {others.length > 0 && (
          <div className={styles.footer}>
            {others.map((other) => (
              <Link
                key={other.id}
                to={sessionPath(other)}
                className="sf-btn sf-btn--ghost sf-btn--sm"
              >
                {t("diario.regattaDay.other", { time: fmtDateTime(other.started_at) })}
              </Link>
            ))}
          </div>
        )}
      </div>
    </article>
  );
}
