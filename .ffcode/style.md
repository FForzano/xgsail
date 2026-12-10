# Project style (deviations and additions to ffcode-core)

Only what differs from the general rules in `ffcode-core`. Empty = general rules apply.
The full reasoning is in `context.md` ("Code Style Guidelines" and "Gotchas").

## Deviations
<!-- rule id from checklist.md -> what applies here and why -->
- C1: comments are minimal, only a non-obvious *why*.
- U1: `styles/global.css` holds only the cross-cutting `sf-*` primitives; anything feature-scoped is a colocated `Component.module.css`.

## Project conventions
<!-- naming, layering, where things live, language of comments/docs -->
- Page regions are `Section`; `Card` is only an innermost discrete entity (never a Card of Cards).
- `RichText.tsx` is the only place allowed to use `dangerouslySetInnerHTML`; prose DTO fields use the `backend/richtext.py` types.
- A visual change that alters a token, primitive or rule updates `DESIGN.md` in the same task.
