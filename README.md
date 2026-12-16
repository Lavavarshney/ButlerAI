# Butler AI – Hotel Housekeeping Board

A full-stack hotel housekeeping management board built with **Next.js (App Router, JavaScript)**, **Tailwind CSS**, **PostgreSQL (Neon)**, **Prisma**, **Groq AI**, and **Zod**.

## Features
- **Housekeeping Dashboard:** Rooms grouped by `occupied`, `dirty`, and `ready` with loading, empty, and error states, designed mobile-first for housekeeping staff.
- **Room Actions:** View room details, assign cleaners, check out guests (`occupied → dirty` + creates 1 cleaning task), and complete tasks (`dirty → ready`).
- **AI Guest Requests (Groq + Zod):** Guests submit natural-language requests. Groq extracts `roomNumber`, `requestedAction`, `taskOrNote`, and `needsClarification`. Ambiguous or failed requests are preserved for staff review; only approved requests create tasks.
- **Messy Booking Events:** `POST /api/booking-events` handles duplicate `event_id`s and out-of-order `occurred_at` timestamps.

## Setup
1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env` and set `DATABASE_URL` (PostgreSQL) and `GROQ_API_KEY`.
3. Push schema & seed 10 sample rooms (`101`–`110`):
   ```bash
   npx prisma db push
   npx prisma db seed
   ```
4. Start the dev server:
   ```bash
   npm run dev
   ```

## Testing
```bash
npm test
```
Runs Jest + React Testing Library (`__tests__/api.test.js` and `__tests__/components.test.js`).

## Deployment (Vercel)
1. Push this repo to GitHub.
2. Import the project in Vercel.
3. Add `DATABASE_URL` and `GROQ_API_KEY` in Vercel **Project Settings → Environment Variables**.
4. Deploy!
