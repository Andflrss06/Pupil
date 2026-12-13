---
version: 1
slug: "frontend-src-pages-newsession-tsx"
primary_target: "frontend/src/pages/NewSession.tsx"
related_targets: []
---

# New session · Student Builder

**Scope:** One screen (mobile-first, 390px reference), plus the shell it needs: app frame, i18n provider, trait catalog, routing to Chat (stub).
**Mode:** Operate — the visitor completes a task.
**Audience:** A student 13–22 revising something they were already taught, one hand on a phone, in a short window.
**Job:** Name the topic, build the virtual student from traits, see the student described back in one sentence, start explaining.
**Proof:** Trait limits and conflicts are enforced and explained; the profile sentence is generated live from the selection; the button is blocked until a valid profile exists.
**Constraints:** All copy through i18n (en/es/hi, real Devanagari). WCAG AA, 44px targets, no information by colour alone, 200% text resize. No images, no emoji-as-icon. React + Vite + TS + Tailwind, tokens not ad-hoc values.

## Direction contract

**THESIS:** The builder is a revision poster you add to — one hand-ruled spine, four branches of traits, a highlighter mark for every choice. It refuses the chip-and-form onboarding that every study app ships, and refuses the RPG character creator that the subject invites.

**OWN-WORLD:** Poster paper `#FBFAF4` carrying a fine grain, ink `#1A1A18`, spine and nodes in `#3E7C59`, and one saturated mark: highlighter `#E8C63C` at 62%. Mukta sets the written words, Tiro Devanagari Hindi sets the caption slip. Rules are hand-drawn, slightly off-axis, tapered. Selection is always a swipe of highlighter behind the word, never a pill.

**STORY:** The student recognises the poster from their own wall, watches the listener take shape branch by branch, reads the sentence the app writes back, and taps once to start. They leave knowing the student is specific, changeable, and theirs.

**FIRST VIEWPORT:** A pinned sheet, tape at the top edge, `Pupil · session 14`. Title `Photosynthesis` at 34/700 with a hand-ruled underline. A green spine at x=41 with four nodes; each node names a branch in 9.5px tracked caps and holds its leaves as 15px words either side. At the foot, a taped slip holds the live sentence; below it an ink button, full width, 50px.

**FORM:** Revision Wall Poster, grounded list position 1, `seed:09dc0ddc2a9427b8`.

**FINISH:** "unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance".

## Open decisions

- **Settled in build:** the topic is the poster title — a wrapping, growing textarea (120 chars, no newlines) with the hand rule as its only chrome.
- **Settled in build:** the branch spine runs from the first node to the foot of the last branch.

## Status

**Finish review:** `ship` for the eight scored fixes, 2026-12-13. The review's recaptures live in `.impeccable/review/` (local only). Delivered adaptations recorded by the review: the headline is 32/700 rather than 34/700 so the localized question holds at 390px; the refusal note sits under its branch rather than inline; the slip sentence is Tiro per OWN-WORLD. The eight fixes were the sentence highlighter, the 62% mark material, removal of the branch rules and rust limits, the `#3E7C59` spine, the Tiro refusal note, an ink-readable first view with a required topic, the solid disabled action, and 44px/AA corrections.
