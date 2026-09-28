# ASTD Nest

An AI-powered relocation assistant. Compare apartment candidates by **daily
lifestyle fit** - commute time and cost to the places you actually go (work,
gym, grocery, school) across driving, transit, walking, and cycling - not rent
alone. Routes render on an interactive map, and an AI assistant explains the
tradeoffs and recommends the best fit.

## Stack

- Next.js 16 (App Router) + React 19, TypeScript (strict)
- Tailwind CSS v4
- Google Maps Platform (Routes API + Geocoding API server-side; Maps JS +
  Places client-side)
- OpenAI via the Vercel AI SDK (streaming)
- Client state persisted to `localStorage` (no database/auth in v1)

## Getting started

1. Install dependencies:

   ```bash
   npm install
   ```

2. Copy the env template and fill in your keys:

   ```bash
   cp .env.example .env.local
   ```

   | Variable | Used by | Secret? |
   | --- | --- | --- |
   | `NEXT_PUBLIC_GOOGLE_MAPS_BROWSER_KEY` | Browser (Maps JS + Places) | No (ships in bundle) |
   | `GOOGLE_MAPS_SERVER_KEY` | Server (Routes + Geocoding) | Yes |
   | `OPENAI_API_KEY` | Server (AI SDK) | Yes |

3. Run the dev server:

   ```bash
   npm run dev
   ```

   Open [http://localhost:3000](http://localhost:3000).

## Architecture

- `src/app/page.tsx` - single workspace page rendering `WorkspaceShell`.
- `src/components/` - `workspace/` panels, `map/`, `inputs/`, `ui/` primitives.
- `src/lib/store/` - React Context + reducer store, persisted to `localStorage`.
- `src/lib/google/` - server geocode/routes wrappers + client maps loader.
- `src/lib/ai/` - model config + prompt builder.
- `src/lib/cost/`, `src/lib/score.ts` - cost and weighted-fit calculations.
- `src/app/api/` - route handlers:
  - `POST /api/geocode` - resolve a place to coordinates.
  - `POST /api/commute` - apartment x destination x mode matrix (time, cost,
    polyline).
  - `POST /api/recommend` - streaming AI tradeoff explanation.

## Security notes (read before deploying)

These are called out because they have real cost/security impact:

1. **Restrict your Google keys.** The browser key is public by design; lock it
   down in Google Cloud with an **HTTP referrer** restriction (your domain) and
   an **API** restriction (Maps JavaScript API + Places API only). The server
   key must be restricted by **IP** and **API** (Routes API + Geocoding API)
   and must never be exposed with a `NEXT_PUBLIC_` prefix.
2. **Public paid endpoints.** In v1 there is no auth, so `/api/commute` and
   `/api/recommend` call paid APIs on every request. They enforce input caps
   and basic per-IP rate limiting (`src/lib/rate-limit.ts`), but the limiter is
   in-memory and per-instance. For production, move it to a shared store (e.g.
   Redis) and add bot protection / per-user quotas / spend caps.
3. **Server secrets** (`GOOGLE_MAPS_SERVER_KEY`, `OPENAI_API_KEY`) are read via
   `src/lib/env.ts`, which imports `server-only` so an accidental client import
   fails the build.

## Known v1 tradeoffs

- Commute routes are computed per apartment x destination x mode via the Routes
  API `computeRoutes` (needed for polylines and because the matrix endpoint does
  not support transit). This scales as paid calls; caps in `/api/commute` bound
  the fan-out. Caching/batching is a natural next optimization.
- No persistence beyond the browser. Clearing site data resets the workspace.
