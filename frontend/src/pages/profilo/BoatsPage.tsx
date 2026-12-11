import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronRight, Flag, NotebookPen, NotebookText, Plus } from "lucide-react";
import { boatsService, boatKeys } from "@/services/boats";
import type { Boat, BoatClass } from "@/types";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/useToast";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { InputField } from "@/components/ui/InputField";
import { Spinner } from "@/components/ui/Spinner";
import { EmptyState } from "@/components/ui/EmptyState";
import { ClassPicker } from "@/components/common/ClassPicker";
import { BoatSilhouette } from "@/components/race/BoatSilhouette";
import styles from "./BoatsPage.module.css";

export function BoatsPage() {
  const { t } = useTranslation();
  const { refreshCaps } = useAuth();
  const { notify } = useToast();
  const queryClient = useQueryClient();
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState({ name: "", sail_number: "", boat_class_id: "" });

  const boats = useQuery({ queryKey: boatKeys.mine, queryFn: () => boatsService.list(true) });
  const claimSuggestions = useQuery({
    queryKey: boatKeys.claimSuggestions,
    queryFn: boatsService.listClaimSuggestions,
  });
  const classes = useQuery({
    queryKey: boatKeys.classes(),
    queryFn: () => boatsService.listClasses({ limit: 1000, sort: "name" }),
  });

  const create = useMutation({
    mutationFn: () =>
      boatsService.create({
        name: form.name,
        sail_number: form.sail_number || null,
        boat_class_id: form.boat_class_id || null,
      }),
    onSuccess: async () => {
      setCreating(false);
      setForm({ name: "", sail_number: "", boat_class_id: "" });
      await queryClient.invalidateQueries({ queryKey: boatKeys.all });
      await refreshCaps(); // creator became boat owner
    },
    onError: () => notify(t("errors.generic"), "error"),
  });

  if (boats.isLoading) return <Spinner />;

  const boatClass = (id: string | null) => (id && classes.data?.find((c) => c.id === id)) || null;

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    create.mutate();
  };

  return (
    <>
      <header className={styles.header}>
        <h1 className="sf-page-title">{t("boats.title")}</h1>
        <Button data-tour="profilo-add-boat" onClick={() => setCreating(true)}>
          <Plus size={18} aria-hidden="true" />
          {t("boats.addBoat")}
        </Button>
      </header>
      {!!claimSuggestions.data?.length && (
        <Link to="/profilo/barche/rivendica" className={styles.claimHint}>
          {t("boats.claimSuggestionsHint", { count: claimSuggestions.data.length })}
          <ChevronRight size={18} aria-hidden="true" />
        </Link>
      )}
      {boats.data?.length === 0 ? (
        <EmptyState>{t("boats.empty")}</EmptyState>
      ) : (
        <ul className={styles.grid}>
          {boats.data?.map((b, index) => (
            <BoatCard
              key={b.id}
              boat={b}
              boatClass={boatClass(b.boat_class_id)}
              dataTour={index === 0 ? "profilo-boat-card" : undefined}
            />
          ))}
        </ul>
      )}
      <nav className={styles.more}>
        <Link to="/profilo/barche/modelli">
          <NotebookPen size={18} aria-hidden="true" />
          {t("noteTemplates.title")}
        </Link>
        <Link to="/profilo/barche/rivendica">
          <Flag size={18} aria-hidden="true" />
          {t("boats.claimTitle")}
        </Link>
      </nav>

      {creating && (
        <Modal title={t("boats.addBoat")} onClose={() => setCreating(false)}>
          <form onSubmit={onSubmit}>
            <InputField
              label={t("common.name")}
              id="boat-name"
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              required
            />
            <InputField
              label={t("boats.sailNumber")}
              id="boat-sail"
              value={form.sail_number}
              onChange={(e) => setForm((f) => ({ ...f, sail_number: e.target.value }))}
            />
            <ClassPicker
              label={t("boats.boatClass")}
              id="boat-class"
              classes={classes.data ?? []}
              value={form.boat_class_id}
              onChange={(id) => setForm((f) => ({ ...f, boat_class_id: id }))}
            />
            <div className="sf-form__actions">
              <Button type="submit" disabled={create.isPending || !form.name}>
                {t("common.create")}
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}

/** The boat's photo; without one, its sail number over the hull in plan view. */
function Hero({ boat, boatClass }: { boat: Boat; boatClass: BoatClass | null }) {
  const photo = boat.photos.find(Boolean);
  if (photo) {
    return (
      <div className={styles.photo}>
        <img src={photo.url} alt="" />
      </div>
    );
  }
  return (
    <div className={styles.marking}>
      <span className={styles.drawing}>
        <BoatSilhouette
          silhouette={boatClass?.silhouette}
          hullType={boatClass?.hull_type}
          height={200}
          color="var(--sf-surface-2)"
        />
      </span>
      {boat.sail_number && <span className={styles.sail}>{boat.sail_number}</span>}
    </div>
  );
}

function BoatCard({
  boat,
  boatClass,
  dataTour,
}: {
  boat: Boat;
  boatClass: BoatClass | null;
  dataTour?: string;
}) {
  const { t } = useTranslation();
  // Without a photo the sail number is already large in the hero.
  const sail = boat.photos.find(Boolean) ? boat.sail_number : null;
  const meta = [sail, boatClass?.name].filter(Boolean).join(" · ");
  return (
    <li className={styles.card} data-tour={dataTour}>
      <Hero boat={boat} boatClass={boatClass} />
      <div className={styles.info}>
        <div className={styles.main}>
          <Link to={`/profilo/barche/${boat.id}`} className={styles.name}>
            {boat.name}
          </Link>
          <span className={styles.meta}>
            {boatClass?.logo && <img src={boatClass.logo.url} alt="" />}
            {meta}
            {boat.is_guest && (
              <span className="sf-badge sf-badge--sm">{t("boats.guestBadge")}</span>
            )}
          </span>
        </div>
        <Link
          to={`/profilo/barche/${boat.id}/quaderno`}
          className={styles.notebook}
          aria-label={t("boatNotes.openFor", { name: boat.name })}
          title={t("boatNotes.open")}
        >
          <NotebookText size={20} />
        </Link>
      </div>
    </li>
  );
}
