import { useTranslation } from "react-i18next";
import { Cpu, GraduationCap, Sailboat, Settings, Users, Wind, type LucideIcon } from "lucide-react";
import { HubLayout, type HubEntry } from "@/components/layout/HubLayout";

type Key = "appSettings" | "windStations" | "users" | "deviceTypes" | "boatClasses" | "quiz";

export function AdminLayout() {
  const { t } = useTranslation();
  const entry = (key: Key, path: string, icon: LucideIcon, tone: HubEntry["tone"]): HubEntry => ({
    to: `/admin/${path}`,
    label: t(`admin.${key}`),
    hint: t(`admin.hub.${key}`),
    icon,
    tone,
  });

  return (
    <HubLayout
      root="/admin"
      title={t("admin.title")}
      header={<h1 className="sf-page-title">{t("admin.title")}</h1>}
      groups={[
        [
          entry("users", "users", Users, "success"),
          entry("windStations", "wind", Wind, "primary"),
          entry("quiz", "quiz", GraduationCap, "success"),
        ],
        [
          entry("boatClasses", "boat-classes", Sailboat, "primary"),
          entry("deviceTypes", "device-types", Cpu, "muted"),
          entry("appSettings", "settings", Settings, "muted"),
        ],
      ]}
    />
  );
}
