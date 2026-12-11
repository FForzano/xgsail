import { useSyncExternalStore } from "react";

// Same breakpoint as global.css, for the few places where the markup differs.
const query = () => window.matchMedia("(max-width: 700px)");

function subscribe(onChange: () => void) {
  const media = query();
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
}

export function useIsPhone() {
  return useSyncExternalStore(subscribe, () => query().matches);
}
