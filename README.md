<p align="center">
  <img src="https://github.com/user-attachments/assets/d69027e3-9740-4370-b651-d6f7d28c605b" alt="Kiwi: buy and sell secondhand items with foreigners living in Korea" width="100%" />
</p>

<p align="center">
  <a href="https://github.com/itsaslanov/kiwikorea/actions/workflows/ci.yml"><img src="https://github.com/itsaslanov/kiwi/actions/workflows/ci.yml/badge.svg" alt="CI" /></a>
  <img src="https://img.shields.io/badge/Next.js-16-black?logo=nextdotjs" alt="Next.js 16" />
  <img src="https://img.shields.io/badge/Prisma-7-2D3748?logo=prisma" alt="Prisma 7" />
  <img src="https://img.shields.io/badge/PostgreSQL-4169E1?logo=postgresql&logoColor=white" alt="PostgreSQL" />
</p>

<p align="center">
  <a href="https://kiwikorea.com"><strong>Live: Kiwikorea.com</strong></a>
</p>

---

Kiwi is a Karrot-style secondhand marketplace for foreigners in Korea, in English. You post an item with a few photos, people nearby message you, and you meet up at a public spot to finish the deal. Sellers link a Kakao account to get a verified badge, and every deal can end with a review.

## Features

**Buying and selling**
- Listings with up to 5 photos, compressed to WebP in the browser before upload
- Optional AI listing assistant: photos on the sell form are analyzed and the title, category, price, condition and description fill in automatically (Google Gemini; off without a key)
- Four condition levels (New, Good, Fair, For parts), each with a fixed description
- Home feed and search with category, area, price and condition filters, sorted by newest or price
- Cursor-paged feed: 20 items per page, the first 3 pages load while scrolling, then a "Load more items" button
- Meet-up spot picked from Naver place search, with a map preview on the listing page
- Mark as reserved or sold, choose who bought it, save items, and get notified about price drops

**Chat and deals**
- One chat per buyer and listing, with price offers the seller can accept or decline
- Live chat over WebSockets (Ably): new messages, offers, edits, offer replies and "Read" receipts appear instantly, with a typing indicator
- Edit a message within 15 minutes, copy it, or delete it for everyone
- Reviews only after a sale, from the seller or the chosen buyer, one each per deal
- In-app notifications for messages, offers, reviews, price drops and warnings, with a bell badge that updates live

**Accounts and safety**
- Sign in with Kakao, Google, or a 6-digit email code. No passwords
- Selling requires a linked Kakao account, which also shows the verified badge
- Report listings, users and messages, and block users in both directions
- Safety limits: per-user rate limits on chat messages and edits, offers, new and edited listings, photo uploads, reviews and reports, with a message saying how long to wait
- Logged-in devices list, account deletion with a grace period, and a nightly purge
- Light and dark theme that follows the system setting

**Admin** (`/admin`)
- Dashboard with open reports, daily activity and a 30-day listings chart
- Reports queue: dismiss, warn, suspend for 7 days, ban, or hide the listing
- Listings, users and reviews pages, with a "possible review swap" flag
- Warnings and suspensions carry a reason that the user sees in their banner, and reach the user live without a reload
- Every admin action is written to the audit log
- A fresh email code is required before `/admin`, valid for 12 hours

## Tech stack

| Layer | Tech |
| --- | --- |
| Framework | Next.js 16 (App Router, Server Components, Server Actions), React 19, TypeScript |
| Styling | Tailwind CSS 4 with design tokens, next-themes, Lucide icons |
| Data | PostgreSQL on Supabase, Prisma 7 with the `pg` adapter |
| Auth | Better Auth: Kakao, Google, email codes |
| Email | Resend |
| Photos | Supabase Storage through the S3 API, presigned uploads |
| Maps | Naver Maps (map, static map, reverse geocoding) and NAVER API HUB local search |
| AI (optional) | Google Gemini API (vision + JSON output) for the sell form's auto-fill, server-only plain fetch |
| Realtime | Ably WebSockets (`@ably/pubsub-device` in the browser, `@ably/pubsub-server` on the server), polling as the fallback |
| Hosting | Vercel (functions in Tokyo), Vercel Cron |

## How it works

```
Browser ──▶ Vercel edge (Seoul) ──▶ Next.js app (Tokyo) ──▶ Supabase Postgres
   │  ▲                                  │
   │  │                                  ├──▶ Better Auth ──▶ Kakao, Google, Resend
   │  │                                  ├──▶ Naver Maps and local search
   │  └── WebSocket ◀── Ably ◀───────────┘ publishes signals after each write
   │
   └── photos (presigned upload) ──▶ Supabase Storage
```

Pages are Server Components that read the database with Prisma and are cached by tag, so the feed loads from the cache and is refreshed the moment a listing changes. Every write goes through a Server Action that checks the session, the user's role and Kakao link, and the input before touching the database. Photos never pass through the server: the browser uploads them straight to storage with a short-lived signed link, and the database keeps only the file key.

Live updates go over a WebSocket to Ably. After a write commits, the server publishes a small signal such as "room X changed" or "you have a new notification", never the message text. The browser then reloads that piece of data through the same Server Actions, so every permission check stays on our server. Each logged-in user gets a short-lived token from a Server Action that re-checks the session, chat membership, blocks and suspension on every renewal. The token lets them listen only to their own channel and the chats they belong to, and send typing signals only where they may chat. The Ably SDK loads only for logged-in users. Polling stays on as a safety net: it pauses when the tab is hidden, slows down while idle, and runs less often while the socket is connected. Without an Ably key, the app works the same, on polling alone.

## Getting started

**Requirements:** Node.js 20+, a [Supabase](https://supabase.com/) project, and a [Resend](https://resend.com/) API key. Kakao, Google, Naver, Ably and Gemini keys are optional: each feature turns on only when its keys are set.

```bash
git clone https://github.com/itsaslanov/kiwi.git
cd kiwi
npm install            # also runs prisma generate
cp .env.example .env   # then fill in your values
npx prisma migrate deploy
npm run dev
```

- App: http://localhost:3000
- Admin: http://localhost:3000/admin (after `npm run make-admin`)

To fill a local database with a demo seller and sample listings, run `npx prisma db seed`. The seed refuses to run against a remote database unless `ALLOW_SEED=1` is set, so it can't fill production by accident.

### Environment variables

See [`.env.example`](.env.example) for the full list. The important ones:

| Variable | Required | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | yes | Supabase transaction pooler (port 6543), used by the app |
| `DIRECT_URL` | yes | Supabase session pooler (port 5432), used for migrations |
| `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL` | yes | Signs sessions; the site's full address |
| `RESEND_API_KEY`, `EMAIL_FROM` | yes | Sends sign-in and admin codes |
| `STORAGE_*`, `NEXT_PUBLIC_STORAGE_PUBLIC_URL` | yes | Photo storage through the S3 API (Supabase now, Cloudflare R2 later) |
| `KAKAO_CLIENT_ID`, `KAKAO_CLIENT_SECRET` | optional | Kakao sign-in and the verified badge |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | optional | Google sign-in |
| `NEXT_PUBLIC_NAVER_MAP_CLIENT_ID`, `NAVER_MAP_CLIENT_SECRET` | optional | Maps and reverse geocoding |
| `NAVER_SEARCH_CLIENT_ID`, `NAVER_SEARCH_CLIENT_SECRET` | optional | Meet-up place search |
| `ABLY_API_KEY` | optional | Live updates over WebSockets. The full `appId.keyId:secret` key from your Ably app, server only |
| `GEMINI_API_KEY` | optional | AI listing assistant on the sell form (Google Gemini). Server only; `GEMINI_MODEL` overrides the model |
| `CRON_SECRET` | yes (production) | Protects the nightly purge route |
| `DEV_LOGIN_CODES` | optional | Local only: prints sign-in codes in the terminal instead of emailing them |

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the dev server |
| `npm run build` | Production build |
| `npm start` | Run the production build |
| `npm run lint` | ESLint |
| `npm run make-admin` | Give an account the admin role |
| `npm run purge:deleted` | Run the deleted-accounts purge locally |

## CI/CD

- **CI (GitHub Actions, `.github/workflows/ci.yml`):** runs on every pull request and every push to `main`. Steps: `npm ci`, lint, unit tests, `next typegen` + `tsc --noEmit`, `prisma migrate deploy` against a throwaway Postgres service, then `npm run build`. It uses dummy env values only.
- **Preview deployments:** Vercel builds a preview deployment for every pull request and every pushed branch.
- **Production:** merging to `main` deploys to production on Vercel.
- **Nightly cron (`vercel.json`):** calls `/api/cron/purge-deleted-accounts` daily at 18:00 UTC (03:00 in Korea), protected by `CRON_SECRET`. It wipes accounts whose 30-day deletion grace period has ended and removes expired sessions, login codes and rate-limit counters.
- **Database migrations:** applied by hand with `npx prisma migrate deploy` (it uses `DIRECT_URL`). Neither CI nor the Vercel build touches the production database: CI migrates only its throwaway Postgres, and the build runs `next build` only.

## Deployment

Kiwi runs on Vercel. `vercel.json` places the functions in Tokyo (`hnd1`), next to the Supabase database, and schedules the nightly purge of deleted accounts. Add the variables from `.env.example` in the Vercel project settings and deploy from `main`.

## Project structure

```
src/
  app/
    (main)/            Feed, listings, search, chat, profiles, /me pages, legal pages
    (auth)/            Login, email code, onboarding, admin code, account restore
    admin/             Dashboard, reports, listings, users, reviews, audit log
    api/               Better Auth route, cron purge route
  components/          UI by area (ui, listing, chat, admin, profile, realtime, ...)
  hooks/               Client hooks: polling, realtime subscriptions and typing
  lib/                 Server logic by area: queries and server actions
    realtime/          Ably: channel and event rules, server publishing, tokens, the browser connection
  constants/           Fixed texts, categories, limits, legal texts
  config/site.ts       Brand name, legal details
  proxy.ts             Login redirects
prisma/                Schema, migrations, seed
```

## Testing

```bash
npm test            # run the unit tests once
npm run test:watch  # re-run on save
```

Unit tests (Vitest) cover:
- Login redirect safety (open redirect protection)
- Listing form validation, feed filters and photo key ownership
- The rate limiter: limits, window reset and concurrent hits, with its SQL running on an in-process Postgres (PGlite)
- Chat authorization: only the buyer and seller of a chat can send, offer, reply, edit, delete, mute or read in it, and offer replies are refused across a block
- Photo uploads: only accounts that may sell get upload links, and wrong file types, oversized files and malformed requests are refused
- Realtime:
  - forged or malformed signals are dropped, and typing is accepted only from the other person in the chat
  - tokens cover only the user's own channel and chats, with no typing rights when suspended or blocked
  - an invalid Ably key turns realtime off without breaking the action that publishes
  - chat writes send signals without any message text
  - typing signals are throttled
- Price and time formatting, and device names

GitHub Actions runs lint, the tests, a typecheck and a production build (against a throwaway Postgres) on every push and pull request.

## License

© 2026 Azizbek Aslanov. All rights reserved.
The source is public for portfolio review only.
