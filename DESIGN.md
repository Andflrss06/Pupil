---
name: Pupil
description: A revision poster where the student builds the person they will explain to.
colors:
  paper: "#FBFAF4"
  paper-raised: "#FFFDF7"
  ink: "#1A1A18"
  ink-muted: "#5F5E58"
  ink-faint: "#6B6A63"
  spine: "#1A1A18"
  highlighter: "#E8C63C"
  refusal-rust: "#B0402F"
  rule: "rgba(26, 26, 24, 0.16)"
typography:
  display:
    fontFamily: "Inter, \"Noto Sans Devanagari\", system-ui, sans-serif"
    fontSize: "20px"
    fontWeight: 700
    lineHeight: 1.15
    letterSpacing: "-0.02em"
  body:
    fontFamily: "Inter, \"Noto Sans Devanagari\", system-ui, sans-serif"
    fontSize: "12.5px"
    fontWeight: 400
    lineHeight: 1.375
    letterSpacing: "0em"
  caption:
    fontFamily: "\"Tiro Devanagari Hindi\", Georgia, serif"
    fontSize: "16.5px"
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: "0em"
  annotation:
    fontFamily: "\"Tiro Devanagari Hindi\", Georgia, serif"
    fontSize: "12.5px"
    fontWeight: 400
    lineHeight: 1.375
    letterSpacing: "0em"
  label:
    fontFamily: "Inter, \"Noto Sans Devanagari\", system-ui, sans-serif"
    fontSize: "9.5px"
    fontWeight: 700
    lineHeight: 1.5
    letterSpacing: "0.17em"
  action:
    fontFamily: "Inter, \"Noto Sans Devanagari\", system-ui, sans-serif"
    fontSize: "15.5px"
    fontWeight: 600
    lineHeight: 1.375
    letterSpacing: "0em"
  branch-question:
    fontFamily: "Inter, \"Noto Sans Devanagari\", system-ui, sans-serif"
    fontSize: "15px"
    fontWeight: 600
    lineHeight: 1.375
    letterSpacing: "0em"
  wordmark:
    fontFamily: "Solway, Georgia, serif"
    fontSize: "40px"
    fontWeight: 700
    lineHeight: 1
    letterSpacing: "-0.035em"
rounded:
  mark: "2px"
  tape: "0px"
spacing:
  gutter: "20px"
  branch-indent: "44px"
  touch: "44px"
  rhythm-1: "4px"
  rhythm-2: "8px"
  rhythm-3: "12px"
  rhythm-4: "16px"
  rhythm-5: "24px"
components:
  start-button:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper}"
    typography: "{typography.action}"
    height: "52px"
    padding: "12px 16px"
  topic-input:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    typography: "{typography.display}"
    padding: "0"
    width: "100%"
  poster-leaf:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    height: "44px"
    padding: "0 4px (0 6px from 640px)"
  slip:
    backgroundColor: "{colors.paper-raised}"
    textColor: "{colors.ink}"
    typography: "{typography.caption}"
    rounded: "{rounded.tape}"
    padding: "10px 12px 14px"
  branch-label:
    textColor: "{colors.ink}"
    typography: "{typography.branch-question}"
  refusal-note:
    textColor: "{colors.refusal-rust}"
    typography: "{typography.annotation}"
---

# Design System: Pupil

## Overview

**Creative North Star: "The Revision Wall Poster"**

Pupil looks like the sheet a student pins above a desk: one hand-ruled spine, four branches of words, a highlighter for every choice, and a taped slip at the foot that says the student back to them. The interface is paper, ink, tape and one saturated mark. It is not a form, a chip picker, or an RPG character creator, and it never borrows their furniture. The landing page opens with the same hand: a single drawn eye, its pupil following the pointer, above the wordmark and a handwritten line.

The world is built from materials that behave like stationery: a fine paper grain over the whole ground, slightly off-axis rules, a spine that draws down once on arrival, a slip rotated under tape. Typography splits the work: Inter sets the printed words on the poster (display, body, label and action), Solway sets only the wordmark, and Tiro Devanagari Hindi sets the handwritten annotations — the refusal note, brief asides, and the live sentence. Hindi always renders in a loaded font — Tiro Devanagari Hindi for annotations and Noto Sans Devanagari for UI text — and never a system fallback.

The tone is a good notebook and a sharp friend. Copy is direct, lowercase where the poster would be, and never cheerleading. The only celebratory gesture is the highlighter, and it only appears where the student has chosen something.

**Key Characteristics:**
- One continuous black spine; branches hang from it, not from cards.
- Selection is a highlighter swipe at 62%, never a pill, chip or border.
- A live sentence at the foot is the emotional payoff, not a summary field.
- Refusals are written in rust ink beside the word, not hidden in a tooltip.
- Paper, tape and grain are structural materials, not background decoration.

## Colors

A warm paper field, near-black ink, one black structural line, one yellow mark, and rust reserved for refused choices.

### Primary

- **Spine Ink** (#1A1A18): the single vertical spine and its nodes, drawn in the same black as the type. It is the poster's structure, never a decorative stripe on a box.

### Neutral

- **Paper** (#FBFAF4): the page ground and the sheet itself; always carries the grain.
- **Raised Paper** (#FFFDF7): the taped slip only, so it reads as a separate piece laid on the poster.
- **Ink** (#1A1A18): titles, leaf words, the live sentence, and the primary button fill.
- **Ink Muted** (#5F5E58): secondary instructions, counts, limits, placeholder text and the disabled hint.
- **Ink Faint** (#6B6A63): the quietest body-sized text, including refused leaves before they are struck.
- **Rule** (rgba(26, 26, 24, 0.16)): the slip's inner rule and the sheet's outer edge.

### Tertiary

- **Highlighter** (#E8C63C at 62%): the only saturated surface; every selected leaf and every echoed trait inside the live sentence.
- **Refusal Rust** (#B0402F): only refusals and their handwritten reason. Never informational limits, never decoration.

### Named Rules

**The One Mark Rule.** Highlighter is the only selection state. If a choice needs a new colour, border or shape to be visible, the composition is wrong.

**The Rust Is A Refusal Rule.** Rust means the student cannot choose this and the poster is telling them why. Counts, limits and hints stay muted ink.

### Dark mode

The night sheet is the same poster under a desk lamp, not an "AI dark theme": warm near-black ground (#14130F), warm paper-white ink (#F2EEE1), an ink-white spine (#F2EEE1), rust lifted to (#E07A63), and the highlighter dropped to 34% so it still reads as ink on a dark page. Paper grain inverts to light flecks. The theme is a class on `<html>` (`dark`), stored in `localStorage` under `pupil.theme`, and defaults to the reader's `prefers-color-scheme`; an inline script in `index.html` applies it before paint so night mode never flashes light paper. All other tokens keep their roles.

## Typography

**Display / Body Fonts:** Inter (400–800), with Noto Sans Devanagari (400–700) as its Devanagari companion, then system-ui and sans-serif fallbacks, for display, body, branch question, label and action text. **Wordmark Font:** Solway (700), for the lowercase "pupil" wordmark only. **Annotation Font:** Tiro Devanagari Hindi (regular and italic), for caption and annotation text, handwritten notes and the live sentence.

Inter carries the printed poster and Solway appears only in the wordmark. Noto Sans Devanagari follows Inter in the sans stack, so Hindi UI copy always renders in a loaded face and never falls back to a system font. Tiro is reserved for the hand and serves as the Devanagari companion for annotations: they are italic, slightly warmer, and always shorter than the printed copy.

### Hierarchy

- **Wordmark** (Solway, 700, 40px, 1, -0.035em; 48px from 640px): the landing page's lowercase "pupil" set directly under the eye.
- **Display** (Inter, 700, 20px, 1.15, -0.02em; 24px from 640px): the topic field headline on the builder. Chat and Result reuse the display face for their topic titles at 26px/1.1 (32px from 640px) and 28px/1.1 (34px from 640px).
- **Title** (Inter, 600, 15.5px, 1.375): the primary button label and the strongest control voice; this is the action token.
- **Body** (Inter, 400, 12.5px, 1.375; 13px from 640px): trait leaves, with 44px rows so the words are comfortable to tap. Running text (chat messages, summaries, the composer) ships larger in Inter at 15px/1.625, and section headings use Inter 600 at 16px/1.375. On mobile the composer text is 16px (15px from 640px up) so iOS Safari does not zoom when it receives focus.
- **Caption** (Tiro, 400, 16.5px, 1.5; 17.5px from 640px): the live sentence on the slip.
- **Annotation** (Tiro italic, 400, 12.5px, 1.375): refusal notes and short inline status notes; other handwritten asides share the face at 13–18.5px with relaxed leading.
- **Branch question** (Inter, 600, 15px, 1.375, 0em tracking, sentence case): the builder's branch questions ("Who are you teaching?"); no uppercase transform.
- **Label** (Inter, 700, 9.5px, 1.5, 0.17em tracking, uppercase; 10px from 640px): the slip label only.

## Layout

Mobile-first with a 390px reference. A single sheet is centred at a maximum width of 38rem and carries 20px side gutters, widening to 32px from 640px. The page always fills at least the dynamic viewport height, and the sheet keeps an even 20px gutter above and below so its edges never touch the viewport and the builder stays above the fold.

The spine sits 21px from the sheet's content edge; branches start at 44px, leaving the spine its own gutter. Branch rows are tight (12px between branches) while the slip and action are pushed to the foot with `margin-top: auto`, so the builder breathes in the middle and the payoff stays in thumb reach. The footer is opaque and docked at the bottom and never overlays content; it keeps 16px of inner bottom padding so the action never touches the sheet edge, and reserves the device safe-area inset.

The landing page centres its hero between the masthead and the action: the eye, then the wordmark 24px below it, then a 25rem-wide serif line 12px below that. The action stays at the foot of the sheet, in thumb reach, rather than crowding the mark.

At 320px the headline wraps to two lines and the poster scrolls vertically; no control ever scrolls sideways. Text fields and consequences reflow; the 44px language targets wrap below the masthead when the row cannot hold both.

## Elevation & Depth

The world is flat paper with three lifted pieces: the sheet, the taped slip, and the tape strips. Depth comes from overlap and a soft directional shadow, never from glows or hard offset shadows.

- **Sheet lift:** `0 2px 4px rgba(26, 26, 24, 0.10), 0 16px 36px rgba(26, 26, 24, 0.16)` under the sheet, which carries a 1px rule edge all around so it reads as a piece of paper taped to a wall.
- **Slip lift:** `1px 2px 6px rgba(26, 26, 24, 0.09)` under the raised slip.
- **Tape lift:** `0 1px 2px rgba(0, 0, 0, 0.06)` on the page tape; `0 1px 1px rgba(26, 26, 24, 0.05)` on the slip tape.
- **Paper grain:** an inline SVG fractal-noise tile at 13% opacity over a 55% layer, multiplied by the ground; it never sits above interactive text.
- **Focus:** a 2px ink outline with 3px offset; the browser default ring is replaced everywhere.

## Shapes

Almost nothing is rounded. Leaves are words with a quiet 35%-ink underline at rest (40% in dark), buttons are rectangles, the slip is a rectangle, and the page tape is a cut strip that straddles the sheet's top edge, half above and half below. The only radii are a 2px softening on highlighter marks and the full-round spine nodes — a 10px dot with a 3px paper ring. Rules are hand-made: the title underline is 212px wide, 3px thick, rotated -0.5°; the spine is 2px and rotated a quarter degree; the slip is rotated -0.45°; tape strips are rotated between 0.8° and -1.6°.

## Components

**Landing mark.** The drawn eye sits centred above the lowercase wordmark (152–200px wide). It is line art in `currentColor`, so it is ink on paper and paper on ink. The pupil follows a mouse or pen across the page (up to 9px horizontally, 6.5px vertically, in the drawing's own units) and the lids blink on a 2.6-6s beat. Touch pointers do not drag the pupil, and `prefers-reduced-motion` stops all three motions while leaving the eye looking straight ahead. The eye is the brand mark, not the student: the live sentence remains the student's presence.

**Topic headline.** A borderless textarea that reads as the poster's title. It wraps, grows with the content, caps at 120 characters, and refuses newlines. Empty, it shows a muted question; filled, it is full ink. The 212px hand rule below it is the field's only chrome. Focus is the global 2px ink ring.

**Poster leaf.** A 44px-tall word button with a 4px horizontal pad (6px from 640px) and a quiet 1px underline at rest (`--underline`: 35% ink light, 40% dark, 4px offset). Hover darkens the underline to ink-muted and drops it to 5px. Selected leaves get the 62% highlighter swipe, which extends 2px left and 6px right of the word, sits 1.15em tall, and draws in over 260ms. Blocked leaves are muted, struck through, still focusable, and explain themselves when activated.

**Branch.** A black node on the spine, a 15px semibold sentence-case question in ink, an optional quiet limit at the right, and a wrapped run of leaves. There is no rule under a branch heading; the spine is the only line.

**Refusal note.** Appears under the branch in Tiro italic rust at 12.5px, announced politely. It names the conflicting trait ("clashes with curious") rather than saying "invalid".

**Slip.** The taped payoff at the foot: raised paper, 1px rule under its label row, the live sentence in Tiro, and every trait echo swiped in highlighter. Its label row carries the count of traits used. Empty, it says "Nobody yet." in muted ink.

**Start button.** Full width, minimum 52px, ink fill, paper text, arrow at the right. Disabled, it is the same solid shape at 40% presence, with a plain-language hint below it; never a dashed outline.

**Start transition.** Starting a session slides the landing sheet up and off the page, then the builder's taped sheet rises from the foot of the screen into place. The outgoing sheet takes 360ms with an accelerating ease; the incoming sheet takes 460ms on `--ease-draw`. Modifier-clicks still open the builder in a new tab, and reduced motion skips straight to it.

**Language switcher.** Three 44px targets in the masthead row, current language in ink with a 2px underline, the others in ink-faint. It wraps below the masthead at narrow widths and never clips.

**Theme toggle.** A 44px target at the left of the masthead, where the old "Pupil" stamp sat: a line-drawn crescent moon in muted ink when the sheet is light, a sun when it is dark. Hover lifts it to full ink; the label reads "Switch to dark mode" / "Switch to light mode" in the active language.

## Do's and Don'ts

### Do:

- **Do** keep one continuous spine from the first node to the foot of the last branch.
- **Do** make selection a 62% highlighter swipe and echo the same swipe inside the live sentence.
- **Do** set handwritten annotations in Tiro Devanagari Hindi italic.
- **Do** keep the 44px touch target even when a leaf is one short word.
- **Do** let the topic headline wrap and grow; a 120-character topic must remain readable.
- **Do** announce refusals in text (`clashes with curious`) and keep the refused leaf focusable.
- **Do** hold every string in i18n and verify the Devanagari with Tiro loaded.

### Don't:

- **Don't** introduce pills, chips, toggles, cards, or a rule under each branch; they turn the poster into a form.
- **Don't** use rust for limits, counts, or emphasis; it is reserved for refusal.
- **Don't** use an avatar, portrait, emoji, or mascot for the virtual student. The sentence is the presence; the landing eye is a brand mark, not the student's face.
- **Don't** use a dashed outline or a drop-zone treatment for disabled buttons.
- **Don't** rely on colour alone for selected, blocked, or error states; pair every state with a mark, strike, underline or text.
- **Don't** add kickers, eyebrows, gradient text, glyph icons, hard offset shadows, or system display faces.
- **Don't** let the highlighter exceed 62% opacity or swell into a sticker; it is a swipe of ink, not a badge.
