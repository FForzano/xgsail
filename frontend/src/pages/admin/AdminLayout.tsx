import { useTranslation } from "react-i18next";
import { Cpu, Sailboat, Settings, Users, Wind } from "lucide-react";
import { SectionLayout } from "@/components/layout/SectionLayout";

export function AdminLayout() {
  const { t } = useTranslation();
  return (
    <SectionLayout
      tabs={[
        { to: "/admin/settings", label: t("admin.appSettings"), icon: Settings },
        { to: "/admin/wind", label: t("admin.windStations"), icon: Wind },
        { to: "/admin/users", label: t("admin.users"), icon: Users },
        { to: "/admin/device-types", label: t("admin.deviceTypes"), icon: Cpu },
        { to: "/admin/boat-classes", label: t("admin.boatClasses"), icon: Sailboat },
      ]}
    />
  );
}
