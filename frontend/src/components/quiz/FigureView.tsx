import type { QuizFigure } from "@/types";
import { BuoyFigure } from "@/components/quiz/BuoyFigure";
import { FlagFigure } from "@/components/quiz/FlagFigure";
import { KnotFigure } from "@/components/quiz/KnotFigure";
import { PartsFigure } from "@/components/quiz/PartsFigure";
import { TacticFigure } from "@/components/quiz/TacticFigure";
import { TrimFigure } from "@/components/quiz/TrimFigure";

/** The one place that turns a figure into a drawing: a figure without a kind is
 * a tactical plan, which is what every figure was before there were others. */
export function FigureView({ figure }: { figure: QuizFigure }) {
  switch (figure.kind) {
    case "flag":
      return <FlagFigure figure={figure} />;
    case "knot":
      return <KnotFigure figure={figure} />;
    case "parts":
      return <PartsFigure figure={figure} />;
    case "trim":
      return <TrimFigure figure={figure} />;
    case "buoy":
      return <BuoyFigure figure={figure} />;
    default:
      return <TacticFigure figure={figure} />;
  }
}
