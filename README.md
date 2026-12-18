# Pupil

**Learn by teaching an AI.** Built for **Ryze Hacks 2026** — track: **AI in Education**.

Pupil is a mobile-first web app based on the Feynman technique. Pick a topic, build a virtual "student" from personality and learning traits (for example, *a 10-year-old who loves football and gets distracted easily*), then explain the topic to them by typing or speaking. Gemini plays the confused student: it asks questions and never explains the topic or gives the answer. At the end, Pupil scores your explanation and shows the exact gaps in your understanding.

---

## What it does

- **Choose a topic and build a virtual student** from traits: age level, interests, accessibility needs, and personality. Some trait combinations conflict, and the app explains why.
- **Explain in a chat** — out loud with the microphone (transcribed by Gemini) or by typing. The virtual student stays in character and only asks questions.
- **Add study material (optional)** — upload PDF, DOCX, PPTX, text, image, or audio files, or paste notes, so the evaluation can check your explanation against your own material.
- **Get feedback** — accuracy, clarity, analogies, and adaptation scores, plus strengths, specific knowledge gaps, a short summary, and a suggested next step.
- **Retry with a different student** — repeat the same topic with another profile and compare your scores.
- **Three languages** — English, Spanish, and Hindi, switchable at any time, including the conversation and feedback.
- **Accessible by design** — keyboard-friendly, screen-reader labels, large touch targets, responsive on phones and desktop, light and dark themes.

The AI is deliberately kept ignorant: its job is to expose gaps by genuinely failing to understand, not to teach.

---

## How to run it

You can visit **[pupil-hazel.vercel.app](https://pupil-hazel.vercel.app)** and then proceed with the other instructions below.

### Requirements

- Docker Desktop with Docker Compose
- Node.js 18+ and npm
- A Gemini API key from Google AI Studio

### 1. Configure environment

Copy `.env.example` to `.env` in the project root and set your key:

```env
GEMINI_API_KEY=your_api_key_here
```

You can also optionally set `GEMINI_MODEL` and `GEMINI_MODEL_EVAL` (defaults are included in `.env.example`).

### 2. Start the backend and database

```bash
docker compose up --build
```

This starts PostgreSQL and the FastAPI backend at `http://localhost:8000`. Database tables are created automatically.

### 3. Start the frontend

In a second terminal:

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173` and start a session.

Optional: if your backend is not at `http://localhost:8000`, set `VITE_API_URL` in `frontend/.env.local`.

---

## Privacy

- **No accounts, no personal data** — each browser gets an anonymous device ID.
- **Gemini API key stays on the server** — the browser never calls Gemini directly.
- **No audio or files stored** — voice recordings and uploaded files are processed in memory; only the final text is saved.
- **Device isolation** — a device cannot access another device's sessions or materials.

---

## Known limitations

- Data is tied to the browser's local device ID, so it is lost if browser storage is cleared.
- The progress endpoint exists in the API, but there is no progress screen in the app yet.
- Exam-photo mode and read-aloud replies are not included.
- Hindi and Spanish translations would benefit from review by native speakers.
- Rate limiting is in-memory and suitable for a demo, not large-scale production.

---

## More details

For the full product and technical specification, see [`CONTEXT.md`](./CONTEXT.md), [`PRODUCT.md`](./PRODUCT.md), and [`DESIGN.md`](./DESIGN.md).
