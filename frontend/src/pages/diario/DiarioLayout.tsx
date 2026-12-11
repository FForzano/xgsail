import { useTranslation } from "react-i18next";
import { NotebookText, TrendingUp, Users } from "lucide-react";
import { SectionLayout } from "@/components/layout/SectionLayout";

export function DiarioLayout() {
  const { t } = useTranslation();
  return (
    <SectionLayout
      tabs={[
        {
          to: "/diario/personale",
          label: t("diario.myDiary"),
          icon: NotebookText,
          dataTour: "diario-tabs",
        },
        { to: "/diario/circoli", label: t("diario.clubsDiary"), icon: Users },
        { to: "/diario/progressi", label: t("progress.title"), icon: TrendingUp },
      ]}
    />
  );
}
