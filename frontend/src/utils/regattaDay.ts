import type { TFunction } from "i18next";
import type { RegattaDayRef } from "@/types";

/** "1–3" for a contiguous run, "1, 3" otherwise. */
function numbers(list: number[]) {
  const sorted = [...list].sort((a, b) => a - b);
  const first = sorted[0]!;
  const last = sorted[sorted.length - 1]!;
  const run = sorted.length > 2 && last - first === sorted.length - 1;
  return run ? `${first}–${last}` : sorted.join(", ");
}

/** "Day 1 · Races 1–3" */
export function regattaDayLabel(t: TFunction, day: RegattaDayRef) {
  const parts = [t("diario.regattaDay.day", { number: day.day_number })];
  if (day.race_numbers.length) {
    const key = day.race_numbers.length > 1 ? "races" : "race";
    parts.push(t(`diario.regattaDay.${key}`, { numbers: numbers(day.race_numbers) }));
  }
  return parts.join(" · ");
}
