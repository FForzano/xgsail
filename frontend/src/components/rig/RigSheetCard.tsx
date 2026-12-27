import { useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { Camera, ChevronDown, ChevronUp, Pencil, Star, X } from "lucide-react";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { OptionsMenu } from "@/components/ui/OptionsMenu";
import { RichText } from "@/components/ui/RichText";
import { RigGrid } from "@/components/rig/RigGrid";
import { useMediaUpload } from "@/hooks/useMediaUpload";
import { useToast } from "@/hooks/useToast";
import { rigService } from "@/services/rig";
import { fmtDate } from "@/utils/format";
import type { RigSheet, UUID } from "@/types";
import styles from "./Rig.module.css";

const MAX_PHOTOS = 3;

export function RigSheetCard({
  sheet,
  manager,
  inOuting,
  windBand,
  onEdit,
  onCopy,
  onReference,
  onDelete,
  onPhotosChanged,
}: {
  sheet: RigSheet;
  manager: boolean;
  /** Shown on the outing's own page: open, and no link back to it. */
  inOuting: boolean;
  /** Column of the outing's wind; the base one is lit otherwise. */
  windBand: number | null;
  onEdit: () => void;
  onCopy: () => void;
  onReference: () => void;
  onDelete: () => void;
  onPhotosChanged: () => Promise<unknown>;
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(inOuting || sheet.is_reference);
  const author = [sheet.author?.first_name, sheet.author?.last_name].filter(Boolean).join(" ");
  const meta = [sheet.sheet_date && fmtDate(sheet.sheet_date), author].filter(Boolean).join(" · ");
  const reference = sheet.is_reference ? "rig.unsetReference" : "rig.setReference";
  const menu = [
    ...(manager ? [{ label: t(reference), onClick: onReference }] : []),
    { label: t("rig.copy"), onClick: onCopy },
    ...(sheet.can_edit ? [{ label: t("common.delete"), onClick: onDelete, danger: true }] : []),
  ];

  return (
    <Card>
      <button type="button" className={styles.head} aria-expanded={open}
        onClick={() => setOpen((v) => !v)}>
        <span className={styles.headText}>
          <span className={styles.titleRow}>
            <span className={styles.title}>{sheet.name}</span>
            {sheet.is_reference && (
              <span className={`sf-badge ${styles.badge}`}>
                <Star size={12} aria-hidden /> {t("rig.reference")}
              </span>
            )}
          </span>
          {meta && <span className="sf-muted">{meta}</span>}
        </span>
        {open ? <ChevronUp size={18} aria-hidden /> : <ChevronDown size={18} aria-hidden />}
      </button>
      {open && (
        <div className={styles.body}>
          <RigGrid table={sheet.table} baseBand={windBand ?? sheet.base_band} />
          {sheet.note && <RichText html={sheet.note} tier="basic" />}
          {!inOuting && sheet.session_id && sheet.activity_id && (
            <Link to={`/diario/activities/${sheet.activity_id}/barche/${sheet.session_id}`}>
              {t("rig.openOuting")}
            </Link>
          )}
          <Footer sheet={sheet} onChanged={onPhotosChanged}>
            {sheet.can_edit && (
              <Button variant="ghost" className="sf-btn--sm" onClick={onEdit}>
                <Pencil size={14} /> {t("common.edit")}
              </Button>
            )}
            <OptionsMenu items={menu} />
          </Footer>
        </div>
      )}
    </Card>
  );
}

/** Photos of the sheet, then one action row: add a photo plus `children`. */
function Footer({
  sheet,
  onChanged,
  children,
}: {
  sheet: RigSheet;
  onChanged: () => Promise<unknown>;
  children: ReactNode;
}) {
  const { t } = useTranslation();
  const { notify } = useToast();
  const { boat_id: boatId, id } = sheet;
  const media = useMediaUpload({
    create: () => rigService.createPhoto(boatId, id),
    confirm: (imageId) => rigService.confirmPhoto(boatId, id, imageId),
    onDone: async () => void (await onChanged()),
  });
  const remove = async (imageId: UUID) => {
    try {
      await rigService.removePhoto(boatId, id, imageId);
      await onChanged();
    } catch {
      notify(t("errors.generic"), "error");
    }
  };

  return (
    <>
      {sheet.photos.length > 0 && (
        <div className={styles.photos}>
          {sheet.photos.map((photo) => (
            <div key={photo.image_id} className={styles.photo}>
              <a href={photo.url} target="_blank" rel="noreferrer">
                <img src={photo.url} alt={t("rig.photoAlt", { name: sheet.name })} />
              </a>
              {sheet.can_edit && (
                <Button variant="ghost" className={`sf-btn--icon-sm ${styles.photoRemove}`}
                  aria-label={t("rig.removePhoto")} onClick={() => remove(photo.image_id)}>
                  <X size={14} />
                </Button>
              )}
            </div>
          ))}
        </div>
      )}
      {media.error && <p className={styles.error} role="alert">{t("errors.generic")}</p>}
      <div className={styles.actions}>
        {sheet.can_edit && sheet.photos.length < MAX_PHOTOS && (
          <label className={`sf-btn sf-btn--ghost sf-btn--sm ${styles.upload}`}
            aria-busy={media.busy}>
            <Camera size={14} /> {t("rig.addPhoto")}
            <input type="file" accept="image/*" disabled={media.busy}
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (file) void media.upload(file);
              }} />
          </label>
        )}
        {children}
      </div>
    </>
  );
}
