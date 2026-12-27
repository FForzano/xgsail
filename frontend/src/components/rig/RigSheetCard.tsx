import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { Camera, ChevronDown, ChevronUp, Copy, Pencil, Star, Trash2, X } from "lucide-react";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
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

  return (
    <Card>
      <button type="button" className={styles.head} aria-expanded={open}
        onClick={() => setOpen((v) => !v)}>
        <span className={styles.headText}>
          <span className={styles.title}>{sheet.name}</span>
          <span className="sf-muted">
            {sheet.is_reference ? `${t("rig.reference")} · ${meta}` : meta}
          </span>
        </span>
        {open ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
      </button>
      {open && (
        <div className={styles.body}>
          <RigGrid table={sheet.table} baseBand={windBand ?? sheet.base_band} />
          {sheet.note && <RichText html={sheet.note} tier="basic" />}
          <Photos sheet={sheet} onChanged={onPhotosChanged} />
          {!inOuting && sheet.session_id && sheet.activity_id && (
            <Link to={`/diario/activities/${sheet.activity_id}/barche/${sheet.session_id}`}>
              {t("rig.openOuting")}
            </Link>
          )}
          <div className={styles.actions}>
            {manager && (
              <Button variant="ghost" className="sf-btn--sm" aria-pressed={sheet.is_reference}
                onClick={onReference}>
                <Star size={14} />
                {t(sheet.is_reference ? "rig.unsetReference" : "rig.setReference")}
              </Button>
            )}
            <Button variant="ghost" className="sf-btn--sm" onClick={onCopy}>
              <Copy size={14} /> {t("rig.copy")}
            </Button>
            {sheet.can_edit && (
              <>
                <Button variant="ghost" className="sf-btn--sm" onClick={onEdit}>
                  <Pencil size={14} /> {t("common.edit")}
                </Button>
                <Button variant="ghost" className="sf-btn--icon-sm sf-btn--icon-danger"
                  aria-label={t("common.delete")} title={t("common.delete")} onClick={onDelete}>
                  <Trash2 size={15} />
                </Button>
              </>
            )}
          </div>
        </div>
      )}
    </Card>
  );
}

function Photos({ sheet, onChanged }: { sheet: RigSheet; onChanged: () => Promise<unknown> }) {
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
      {sheet.can_edit && sheet.photos.length < MAX_PHOTOS && (
        <label className={`sf-btn sf-btn--ghost sf-btn--sm ${styles.upload}`}>
          <Camera size={14} /> {t("rig.addPhoto")}
          <input type="file" accept="image/*" disabled={media.busy}
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (file) void media.upload(file);
            }} />
        </label>
      )}
      {media.error && <p className="sf-muted">{t("errors.generic")}</p>}
    </div>
  );
}
