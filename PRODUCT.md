# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

Fixed by `CONTEXT.md`: React + Vite + TypeScript + Tailwind CSS on the frontend; Python 3.11+ / FastAPI / SQLModel / PostgreSQL 16 on the backend; Gemini API server-side only; docker-compose orchestration; i18next for en/es/hi. Mobile-first responsive web app deployed publicly — no native app, no login.

## Users

Primary: students aged 13–22 who are revising a subject they have already been taught, mostly on a phone, often one-handed and in a short, noisy window (bus, corridor, between classes). Many study in a second language; the product ships in English, Spanish and Hindi.

Their job: find out whether they actually understand a topic before an exam, and find the specific holes in their understanding — not to be re-taught the material.

Secondary: the hackathon judges who must be able to open a live link and understand the product in under a minute without installing anything.

## Product Purpose

Pupil is a web app where the student learns by teaching an AI. The student names a topic, assembles a virtual "student" from traits (e.g. a 10-year-old who loves football and gets distracted easily), then explains the topic to that student out loud or in text. Gemini plays the confused student, asks follow-up questions, and never explains the topic itself. At the end it scores the explanation and names the gaps.

Success means the student leaves with a concrete, named list of what they did not understand, plus a record of how that changes over repeated attempts.

## Positioning

The AI is deliberately kept ignorant and in character. It never teaches, never corrects, and never gives the answer — its only job is to expose holes by genuinely failing to understand. Progress is measured as the student's ability to explain to a specific, awkward audience, not as quiz accuracy. A neighbouring study app could not truthfully copy this without giving up its core teaching behaviour.

## Operating Context

- Short phone sessions, one-handed, frequently interrupted.
- The student already has the material; the app is for testing recall and explanation, not first contact with a topic.
- Optional pasted notes act as ground truth for the evaluator only; the virtual student must never reveal them.
- Speaking is expected to be a primary input for explaining aloud (Feynman technique), with typing always available as fallback.
- Users may switch language mid-session; the conversation, evaluation and UI follow it.
- Judged live from a phone browser via a public link, with a 2–3 minute demo video.

## Capabilities and Constraints

Must ship: topic entry with optional source text; trait-based student builder with conflict rules; in-character chat; finish-and-evaluate with scores (accuracy, clarity, analogies, adaptation), strengths, gaps, summary; persistence of sessions, messages and evaluations; progress screen; voice input via the Web Speech API; i18n in en/es/hi; deployed and usable on phone and desktop.

Constraints:
- Anonymous device-id identity only; no accounts, no personal data, no stored audio, no stored uploaded images.
- Gemini API key lives only on the backend; the browser must never call the model.
- Trait prompt fragments are internal and never sent to the client.
- All UI strings go through i18n; no hardcoded copy.
- Solo student developer building with AI assistance: simple, readable, conventional code that the developer can learn from.
- Hackathon build window closes mid-December 2026. Out of scope for this build (decided 2026-12-13): exam-photo mode, read-aloud replies, server-side transcription, shareable result card. The MVP plus Web Speech voice input is the whole demo.

Undecided: deploy hosts (backend, database, frontend), to be chosen after the chat and evaluation work.

## Brand Commitments

- Name: **Pupil** (final; the earlier working name FeynmAIn is retired).
- Tagline direction: "Learn by teaching an AI." / "If you can explain it, you know it."
- Voice: curious, warm, a little playful, but serious about learning — a good notebook and a sharp friend, not a corporate dashboard or a children's game.
- The virtual student is the emotional centre of the app.
- Visual system: the Revision Wall Poster, recorded in `DESIGN.md` (paper, ink, one green spine, one 62% highlighter, Tiro annotations). No logo or mark asset exists; the masthead is the name set in Mukta.

## Evidence on Hand

- `CONTEXT.md` — complete product, technical, data-model, API and design-brief specification. Authoritative; ask before deviating.
- `README.md` — title and event line only.
- No screenshots, demo video, testimonials, user research, analytics or live deployment yet. Claims of usage or results must not be fabricated for the submission.

## Product Principles

1. The AI never teaches. Its ignorance is the mechanism, not a limitation to paper over.
2. Explain to someone specific. Adaptation to the chosen student profile is scored and visible, not decorative.
3. Leave with names, not vibes. Feedback must produce concrete, aggregatable gaps the student can act on.
4. Built for a phone in a noisy hallway: short sessions, one hand, interruption-tolerant.
5. Practise what it preaches. Accessibility is a product feature, not a compliance afterthought.

## Accessibility & Inclusion

Core to the project, not optional:
- Semantic HTML, labelled inputs, visible focus, `aria-live` for incoming student messages, 44 px minimum touch targets, no information conveyed by colour alone, text resizable to 200%.
- Keyboard-only operation must work end to end.
- Voice input is an accessibility feature as well as a convenience, for users who struggle to type.
- Hindi must render properly in a Devanagari-capable typeface — system fallback is not acceptable.
- Layouts must tolerate Spanish and Hindi text expansion without clipping.
- The product is expected to model the accessibility values it teaches.
