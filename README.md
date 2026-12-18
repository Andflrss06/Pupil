# Pupil

Ryze Hacks 2026

## How to run

You can visit **[pupil-hazel.vercel.app](https://pupil-hazel.vercel.app)** and then proceed with the other instructions below.

### Run locally

1. Copy `.env.example` to `.env` and add your `GEMINI_API_KEY`.
2. Start the database and backend with Docker:
   ```bash
   docker compose up --build
   ```
3. In another terminal, start the frontend:
   ```bash
   cd frontend
   npm install
   npm run dev
   ```
4. Open [http://localhost:5173](http://localhost:5173).

