import type { ReactNode } from "react";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { Modal } from "@/components/ui/Modal";
import { useIsPhone } from "@/hooks/useIsPhone";

/** Detail on top of the page: from the bottom on a phone, a dialog elsewhere. */
export function Sheet({
  title,
  onClose,
  footer,
  children,
}: {
  title: string;
  onClose: () => void;
  footer?: ReactNode;
  children: ReactNode;
}) {
  const phone = useIsPhone();
  return phone ? (
    <BottomSheet open onClose={onClose} title={title} footer={footer}>
      {children}
    </BottomSheet>
  ) : (
    <Modal title={title} onClose={onClose} footer={footer}>
      {children}
    </Modal>
  );
}
