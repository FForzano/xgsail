import { useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Megaphone } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { RegattaRaceDays } from "@/components/gruppi/RegattaRaceDays";
import { PostComposer } from "@/components/gruppi/PostComposer";
import { RichText } from "@/components/ui/RichText";
import { fmtDateRange, fmtDateTime } from "@/utils/format";
import { CardMedia } from "./CardMedia";
import { OutingSummary } from "./OutingSummary";
import type { EventItem, UUID } from "@/types";
import styles from "./EventRow.module.css";

/** One activity/regatta rendered as a social-feed-style post card, shared by
 * the club "Eventi" tab and the two diario tabs (Personale / Circoli e
 * gruppi): cover image (or a kind-tinted placeholder), kind + ownership
 * badges, title (linking to the activity/regatta detail page), date and a
 * description preview. Regattas additionally get an inline race-days
 * toggle. */
export function EventRow({
  item,
  manage,
  open,
  onToggle,
  clubId,
  canAnnounce,
  dataTour,
  featured = false,
}: {
  item: EventItem;
  manage: boolean;
  open: boolean;
  onToggle: () => void;
  /** Club owning this event — required together with `canAnnounce` to show
   * the "announce" action (regattas/group activities aren't announced from
   * here, see `ClubEvents.tsx`/`GroupActivities.tsx`). */
  clubId?: UUID;
  canAnnounce?: boolean;
  /** `data-tour` anchor — set only on one row (the first) by callers that
   * use this in a guided-tour step, so the step highlights a single card
   * rather than the whole feed. */
  dataTour?: string;
  /** The latest outing at the head of a personal feed: its readouts and
   * title read at headline size. */
  featured?: boolean;
}) {
  const { t } = useTranslation();
  const [announcing, setAnnouncing] = useState(false);
  const description = item.kind === "activity" ? item.activity.description : item.regatta.description;
  const href = item.kind === "activity" ? `/diario/activities/${item.id}` : `/diario/regate/regatta/${item.id}`;
  return (
    <article className={styles.card} data-tour={dataTour} data-featured={featured || undefined}>
      {item.kind === "activity" ? (
        <CardMedia
          href={href}
          kind={item.kind}
          track={item.activity.thumbnail}
          photo={item.activity.cover_photo}
          photoCount={item.activity.photo_count}
        />
      ) : (
        <CardMedia href={href} kind={item.kind} track={item.regatta.image} />
      )}
      <div className={styles.body}>
        <div className={styles.badges}>
          <span className={`sf-badge ${item.kind === "regatta" ? "sf-badge--regatta" : "sf-badge--activity"}`}>
            {t(`gruppi.eventKind.${item.kind}`)}
          </span>
          {item.ownership && (
            <span className={`sf-badge sf-badge--${item.ownership.kind}`}>
              {t(`diario.ownership.${item.ownership.kind}`)}
              {item.ownership.name ? `: ${item.ownership.name}` : ""}
            </span>
          )}
        </div>
        <Link to={href} className={styles.title}>
          {item.title}
        </Link>
        <span className={styles.meta}>
          {item.kind === "regatta" ? fmtDateRange(item.date, item.endDate) : fmtDateTime(item.date)}
        </span>
        {item.kind === "activity" && item.activity.summary && (
          <OutingSummary summary={item.activity.summary} featured={featured} />
        )}
        <RichText html={description} tier="basic" className={styles.description} />
        {(item.kind === "regatta" || (canAnnounce && clubId)) && (
          <div className={styles.footer}>
            {item.kind === "regatta" && (
              <Button variant="ghost" className="sf-btn--sm" onClick={onToggle}>
                {open ? t("common.close") : t("regate.raceDays")}
              </Button>
            )}
            {canAnnounce && clubId && (
              <Button variant="ghost" className="sf-btn--sm" onClick={() => setAnnouncing(true)}>
                <Megaphone size={14} /> {t("gruppi.announceEvent")}
              </Button>
            )}
          </div>
        )}
      </div>
      {item.kind === "regatta" && open && (
        <div className={styles.expanded}>
          <RegattaRaceDays regattaId={item.id} manage={manage} />
        </div>
      )}
      {announcing && clubId && (
        <Modal title={t("gruppi.announceEvent")} onClose={() => setAnnouncing(false)}>
          <PostComposer
            ownerType="club"
            ownerId={clubId}
            eventRef={{ kind: item.kind, id: item.id }}
            onDone={() => setAnnouncing(false)}
            flush
          />
        </Modal>
      )}
    </article>
  );
}
