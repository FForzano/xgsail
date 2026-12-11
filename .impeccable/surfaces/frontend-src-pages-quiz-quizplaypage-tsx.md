---
version: 1
slug: "frontend-src-pages-quiz-quizplaypage-tsx"
primary_target: "frontend/src/pages/quiz/QuizPlayPage.tsx"
related_targets: ["frontend/src/pages/quiz/QuizHubPage.tsx"]
---

# Sailing quiz (/quiz, /quiz/:topicId, /admin/quiz)

Mode: Operate. Platform: adaptive, phone first. Extends the existing Crew Instruments world.

## Direction contract

THESIS: A quiz round is a short leg sailed buoy by buoy; every answer moves the boat and rounds one mark.

OWN-WORLD: DESIGN.md as shipped. Flat harbour navy, Chart Blue for actions, brass only for earned things, the rope-ring Emblem and the boat glyph of CourseTrack. No mascots, hearts, confetti or leaderboards.

STORY: A sailor with two spare minutes opens a round, learns why from each answer, and sees which topics are turning brass.

FIRST VIEWPORT: Hub: the next round and its Chart Blue start button, then the topics as medallion rows. Play: the course, the question, the answers within thumb reach.

FORM: seed: none (pinned). Rows and one surfaced block, no card grid. The one authored motion is the boat sailing to the next buoy; reduced motion jumps to the final state. Entry points are one row in Progress and one dismissible invite in the diary feed, never a popup or badge. Admin stays a plain list and form.

FINISH: built; checked with screenshots at 390px and 1280px; no independent finish review
