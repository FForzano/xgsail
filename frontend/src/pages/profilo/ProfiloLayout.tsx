import { Link, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useQueryClient } from "@tanstack/react-query";
import { Camera, Heart, Lock, Radio, Sailboat, User } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { HubLayout, type HubEntry } from "@/components/layout/HubLayout";
import { ImageUploader } from "@/components/common/ImageUploader";
import { GradeAvatar } from "@/components/game/GradeAvatar";
import { gradeName } from "@/components/game/labels";
import { Button } from "@/components/ui/Button";
import { useAuth } from "@/hooks/useAuth";
import { useGamification } from "@/hooks/useGamification";
import { useMe } from "@/hooks/useMe";
import { usersService, userKeys } from "@/services/users";
import { canShowSupportLinks } from "@/config/platform";
import styles from "./ProfiloLayout.module.css";

type Key = "details" | "password" | "boats" | "devices" | "info";

function useGroups(): HubEntry[][] {
  const { t } = useTranslation();
  const entry = (key: Key, path: string, icon: LucideIcon, tone: HubEntry["tone"]): HubEntry => ({
    to: `/profilo/${path}`,
    label: t(`profile.${key}`),
    hint: t(`profile.hub.${key}`),
    icon,
    tone,
  });

  return [
    [
      entry("boats", "barche", Sailboat, "primary"),
      entry("devices", "devices", Radio, "success"),
    ],
    [
      { ...entry("details", "anagrafica", User, "muted"), dataTour: "profilo-tabs" },
      entry("password", "password", Lock, "muted"),
      // Store builds use the app stores' own donation systems instead.
      ...(canShowSupportLinks ? [entry("info", "info", Heart, "brass")] : []),
    ],
  ];
}

function PhotoButton() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const me = useMe();
  const queryClient = useQueryClient();

  return (
    <ImageUploader
      crop
      label={t("profile.profileImage")}
      create={usersService.createProfileImage}
      confirm={(id) => usersService.confirmProfileImage(id)}
      onDone={() => queryClient.invalidateQueries({ queryKey: userKeys.me })}
      trigger={(open, busy) => (
        <button
          type="button"
          className={styles.avatar}
          onClick={open}
          disabled={busy}
          aria-label={t("profile.changePhoto")}
        >
          <GradeAvatar
            size={104}
            profileImage={me.data?.profile_image ?? null}
            firstName={user?.first_name}
            lastName={user?.last_name}
          />
          <span className={styles.camera} aria-hidden="true">
            <Camera size={15} />
          </span>
        </button>
      )}
    />
  );
}

function Who() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const grade = useGamification().data?.grade;

  return (
    <header className={styles.who}>
      <PhotoButton />
      <h1 className={styles.name}>
        {[user?.first_name, user?.last_name].filter(Boolean).join(" ") || user?.email}
      </h1>
      {grade && (
        <Link to="/diario/progressi" className={styles.grade}>
          <strong>{gradeName(t, grade.index)}</strong>
          {grade.xp_next !== null && (
            <span>{t("profile.hub.toNext", { left: grade.xp_next - grade.xp })}</span>
          )}
        </Link>
      )}
    </header>
  );
}

function Logout() {
  const { t } = useTranslation();
  const { logout } = useAuth();
  const navigate = useNavigate();
  return (
    <Button
      variant="danger"
      onClick={async () => {
        await logout();
        navigate("/login");
      }}
    >
      {t("auth.logout")}
    </Button>
  );
}

/** Desktop logout lives in the navbar's avatar menu. */
export function ProfiloLayout() {
  const { t } = useTranslation();
  return (
    <HubLayout
      root="/profilo"
      title={t("nav.profilo")}
      groups={useGroups()}
      header={<Who />}
      footer={<Logout />}
    />
  );
}
