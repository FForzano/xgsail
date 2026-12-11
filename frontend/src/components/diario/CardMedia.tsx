import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Camera } from "lucide-react";
import { MediaPlaceholder } from "@/components/common/MediaPlaceholder";
import type { ImageRef } from "@/types";
import styles from "./EventRow.module.css";

function PhotoCount({ count, className }: { count: number; className: string | undefined }) {
  const { t } = useTranslation();
  if (count < 2) return null;
  return (
    <span className={className} aria-label={t("sessions.photoCount", { count })}>
      <Camera size={12} aria-hidden />
      {count}
    </span>
  );
}

/** The image of a diary card. The track render identifies an outing at a glance
 * (where it went, what shape it was), so it keeps the main slot and a photo
 * rides along as an inset; a photo takes the slot only when there is no track.
 * A regatta passes its hero image as `track`. */
export function CardMedia({
  href,
  kind,
  track,
  photo = null,
  photoCount = 0,
}: {
  href: string;
  kind: "activity" | "regatta";
  track: ImageRef | null;
  photo?: ImageRef | null;
  photoCount?: number;
}) {
  const url = track?.url ?? photo?.url;
  return (
    // Same destination as the card's title link, so it stays out of the tab
    // order and the accessibility tree: one named link per card.
    <Link to={href} className={styles.mediaLink} tabIndex={-1} aria-hidden>
      <div className={styles.mediaBox}>
        {url ? (
          // Absolutely positioned in a fixed-ratio box: sizing by the image's
          // own dimensions made cards differ in height with the track's shape.
          <img src={url} alt="" className={styles.media} data-fit={track ? "track" : "photo"} />
        ) : (
          <MediaPlaceholder kind={kind} />
        )}
        {track && photo && (
          <span className={styles.inset}>
            <img src={photo.url} alt="" className={styles.insetImg} />
            <PhotoCount count={photoCount} className={styles.insetCount} />
          </span>
        )}
        {!track && photo && <PhotoCount count={photoCount} className={styles.photoCount} />}
      </div>
    </Link>
  );
}
