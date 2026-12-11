import { Flag, LifeBuoy, Repeat2, Sailboat, Scale, Wind, type LucideIcon } from "lucide-react";
import type { QuizIcon } from "@/types";

export const QUIZ_ICONS: Record<QuizIcon, LucideIcon> = {
  wind: Wind,
  maneuver: Repeat2,
  boat: Sailboat,
  rules: Scale,
  race: Flag,
  safety: LifeBuoy,
};

/** Bank content is Italian first; English is optional per entry. */
export function pickLang<T>(language: string, it: T, en: T | null | undefined): T {
  return language.startsWith("it") || !en ? it : en;
}
