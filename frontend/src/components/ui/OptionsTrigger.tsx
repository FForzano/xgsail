import { useTranslation } from "react-i18next";
import { MoreVertical } from "lucide-react";

/** The "⋮" button opening a `Popover`-based action menu. */
export function OptionsTrigger({
  open,
  toggle,
  dataTour,
}: {
  open: boolean;
  toggle: () => void;
  /** `data-tour` anchor, for menus that are a guided-tour step target. */
  dataTour?: string;
}) {
  const { t } = useTranslation();
  return (
    <button
      data-tour={dataTour}
      className="sf-btn sf-btn--ghost sf-btn--icon-sm"
      aria-label={t("common.options")}
      aria-haspopup="menu"
      aria-expanded={open}
      onClick={toggle}
    >
      <MoreVertical size={16} />
    </button>
  );
}
