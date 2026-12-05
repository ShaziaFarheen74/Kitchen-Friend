# Cook with Shazia's AI Kitchen

A mobile-first PWA for home cooks: a library of Indian recipes you can search and browse,
help deciding what to cook from what is in the kitchen, swaps for missing ingredients, fixes
for dishes that went wrong, and step-by-step cooking. Built from the Claude Design
"Shazia's Kitchen Friend".

**The rule the app follows: database first, AI only when required.** A recipe that is in the
library is served from the library, with no AI call and no web search. AI is asked only for a
dish the library does not have, and what it writes is stored so it is never written twice.

**Stack:** Next.js 16 (App Router), React 19, TypeScript, zustand, Supabase (auth, Postgres
with row-level security, Storage), Cloudflare Workers AI (hosted open-source models), and a
cloud search service for research (Tavily, Brave or Wikipedia). Nothing runs on your laptop
except the app itself during development.

## Run it locally

```bash
npm install
```

```bash
cp .env.example .env.local
```

```bash
npm run dev
```

Every setting is optional. Each part switches on when its variables are set:

| Part | Needs | Without it |
|---|---|---|
| Accounts and sync | Supabase variables + `PIN_PEPPER` | Accounts stay on the device (PIN hashed with PBKDF2) |
| Recipe library | Nothing | Read from the 269 recipes bundled with the app; Studio changes go to `.data/` |
| Recipe library in the database | Supabase variables | (as above) |
| AI | `CLOUDFLARE_ACCOUNT_ID` + `CLOUDFLARE_API_TOKEN` | Library search, browsing, cooking and saved recipes all work. Missing dishes show a "not available right now" message with a retry |
| Photo reading | `CF_AI_VISION_MODEL` | "Snap my fridge" and chat photos say they are switched off |
| Recipe Studio | An admin account (`ADMIN_PHONES` or `profiles.is_admin`) | Closed |

## The recipe library

- **269 recipes** ship with the app in `src/lib/library/seed.json`: 250 in `data/library/*.json`
  plus the 19 the design came with. Every region of India and all 28 states are covered, along
  with Delhi, Jammu & Kashmir and Ladakh.
- Each recipe has ingredients with quantities, steps with timers, time, servings, cuisine,
  region, state, meal types, diet, tips and nutrition.
- **The recipes were written by an AI model for this project and have not been cooked or
  checked by a person.** Review them in Recipe Studio before relying on them. Unpublish
  anything you are not happy with.
- `npm run library:build` validates every recipe, rejects duplicates and rewrites `seed.json`.
- With Supabase configured, the bundled recipes are copied into the `library_recipes` table
  the first time the server reads the library. Only recipes that are not there yet are
  inserted, so edits made in Recipe Studio are never overwritten. To do it by hand instead,
  set `LIBRARY_AUTO_SEED=false` and run `npm run library:seed`.

### Search

Search runs in the database (`library_candidates`, using trigram and array indexes) and is
ranked in `src/lib/library/match.ts`. It handles exact names, capitalisation, alternative and
regional names, spelling and transliteration differences ("biryani" / "biriyani", "pulao" /
"pulav"), and small typing mistakes. When several different recipes fit, it lists them
instead of guessing. It does not fall back to loose matches: a dish that is not there is
reported as not there.

### A dish that is not in the library

1. The library is checked again (another person may have just added it).
2. One request at a time per dish: a lock in the database makes a second person searching for
   the same dish wait for the first result instead of starting another AI call.
3. A cloud search collects references. With no references, the app stops and says so. It
   never writes a recipe from nothing.
4. One call to the model writes a structured recipe from those references.
5. A photograph is looked up (see below). No photo is fine: the default picture is used.
6. The recipe is saved as **AI · awaiting review** with its sources. The person who searched
   sees it at once, clearly marked. It joins the published library when an admin approves it.
7. Searching for it again returns the saved recipe. No AI call.

If the AI is down, busy, over its limit or not configured, the person sees a plain message
and a retry button, and everything else keeps working.

### Photographs

Only photographs with a licence that allows reuse are shown: CC0, public domain, CC BY and
CC BY-SA, from Wikimedia Commons or Openverse, and only when the photo's own title or
description names the dish. The image address, source page, creator, licence and attribution
line are stored with the recipe and shown on the recipe page. Photos are copied into the
`recipe-photos` bucket in Supabase Storage when Supabase is configured.

```bash
npm run library:photos
```

looks up a photograph for every recipe that has none and writes `data/library/photos.json`.
Both sources limit how fast anyone may ask (Openverse allows about 1,000 lookups a day
without an account). The script waits when told to, and lists the recipes it could not finish
checking so you can run it again later; it never records "no photo" just because a source
was busy.
Add `-- --store` to copy them into Supabase Storage and `-- --push` to set them on recipes
already in the database (a photo already on a recipe is never replaced). Then run
`npm run library:build`.

## Recipe Studio

`/studio` is the admin area. It appears on the Profile screen for admins.

- **Review:** AI recipes awaiting review, with their sources. Approve (publishes), reject, or
  edit first.
- **All recipes:** filter by status, region, state, meal type and origin; add a recipe; edit;
  publish or unpublish; upload, find or remove a photo with its attribution.
- **Bulk import:** paste a JSON array (the format of `data/library/_example.json.txt`), check
  it with a dry run, then import as drafts or published.
- **Duplicates:** saving a recipe whose name or alternative names match an existing one is
  stopped with a warning; you can save anyway.
- **AI use:** today's calls, estimated usage against the daily budget, and which services are
  set up.

Who is an admin: any phone number in `ADMIN_PHONES`, or any account with
`profiles.is_admin = true`. People cannot set that flag on themselves; the database only lets
the server change it. Every Studio route checks this on the server. Without Supabase there
are no accounts, so Studio opens only with `STUDIO_LOCAL_KEY`.

## AI

- **Provider:** Cloudflare Workers AI, called only from the server (`src/lib/ai/llm.ts`). The
  account ID and token never reach the browser.
- **Model:** `@cf/meta/llama-3.3-70b-instruct-fp8-fast` by default (`CF_AI_MODEL`). Any Workers
  AI text model with JSON mode can be used. Check each model's licence and terms on
  Cloudflare's model page before switching.
- **Photos:** off unless `CF_AI_VISION_MODEL` names a model that reads images.
- **Structured answers:** every feature has a zod schema (`src/lib/ai/schemas.ts`) sent as a
  JSON schema and checked again on the server.
- **Limits:** per-person requests per minute and per day; an app-wide daily budget
  (`AI_DAILY_NEURON_BUDGET`) checked before every call; a timeout on every call. Each call is
  recorded in `ai_usage`. Cloudflare's free allowance is limited (10,000 neurons a day at the
  time of writing). When it runs out, AI features say so until the next day; the library
  keeps working. The usage figure in Studio is the app's own estimate, not Cloudflare's meter.

| Route | Used by | AI call? |
|---|---|---|
| `GET /api/recipes/search` | Explore search | Never |
| `GET /api/recipes`, `/facets`, `/[id]`, `POST /batch` | Browse, recipe page, saved recipes | Never |
| `POST /api/recipes/discover` | Explore, when a dish is missing | Only if the library still does not have it |
| `/api/ai/ideas` | What can I cook | Library first; the model only when nothing in the library is close |
| `/api/ai/recipe` | Opening an AI-suggested dish | Same path as discover |
| `/api/ai/swaps`, `/fix`, `/cook`, `/parse`, `/chat` | Swaps, Fix my dish, cook-mode questions, typed pantry, Ask Shazia | Yes |
| `/api/ai/snap` | Snap my fridge | Yes, vision model |
| `/api/studio/*` | Recipe Studio | Only "find a photo" reaches outside; no model calls |

## Supabase setup

1. Create a project. Mumbai (ap-south-1) is closest for users in India.
2. Apply the three files in `supabase/migrations/` in order (SQL editor, or `supabase db push`).
   They only add things: no table, column or row is dropped or rewritten, and they are safe to run again.
   - `…_init.sql`: `profiles`, `pantry_items`, `recipes`, `saved_recipes`, `cook_history`,
     `cook_sessions`, `shopping_items` (each person sees only their own rows), and
     `pin_attempts`, `ai_usage` (server only).
   - `…_recipe_library.sql`: `library_recipes` with its search indexes and the
     `library_candidates` search function, `ai_generations` (the per-dish lock),
     `profiles.is_admin`, and the public `recipe-photos` storage bucket.
   - `…_api_grants.sql`: the permissions each API role needs. New Supabase projects give the
     API roles no access to tables by default; without this file every request is refused
     with "permission denied". Visitors can read published library recipes and nothing else;
     signed-in people can also reach their own rows; only the server (secret key) can write
     to the library, the usage log and the locks.
3. Keep **Authentication → Providers → Email** enabled. Login uses internal addresses the
   server creates already confirmed; no email is sent.
4. Copy the URL, the publishable key and the secret key into `.env.local` (or the host's
   settings). Set `PIN_PEPPER` with `openssl rand -base64 48`.

### How mobile + PIN login works

- The phone number becomes `91XXXXXXXXXX@AUTH_EMAIL_DOMAIN`.
- The PIN becomes `HMAC-SHA256(PIN_PEPPER, phone:pin)`, used as the Supabase password. The raw
  PIN is never stored.
- Weak PINs such as 1234, 0000 or 2580 are rejected. After 5 wrong PINs the number is locked
  for 15 minutes.
- The session lives in httpOnly cookies; `src/proxy.ts` refreshes it.
- **Trade-off:** there is no OTP, so the app cannot prove a person owns a number, and a
  forgotten PIN cannot be reset by the user. Support resets it after checking the person:
  `node --env-file=.env.local scripts/reset-pin.mjs 9876543210 4826`. Put the support contact
  in `NEXT_PUBLIC_SUPPORT_CONTACT`.

## Tests

```bash
npm run typecheck
```

```bash
npm test
```

Search and matching rules, the licence allowlist and recipe validation (46 checks).

```bash
npm run build
```

```bash
npm run test:matrix
```

The acceptance matrix, run against the production build with stand-in cloud services
(`tests/helpers/cloud.ts`) that count every AI, search and photo request:

1. A recipe in the library is found with zero AI calls
2. A regional name finds it with zero AI calls
3. A spelling variation finds it
4. A missing dish invokes the AI and is saved as awaiting review
5. Searching for it again uses the saved recipe, zero new AI calls
6. AI unavailable, recipe in the library: works
7. AI unavailable, recipe missing: clear message and retry, nothing made up
8. Quota used up: clear message
9. Two people search the same missing dish at once: written once
10. An admin approves it: published
11. Searching for the approved recipe: from the database, zero AI calls

plus Recipe Studio (add, duplicate warning, edit, photo, unpublish, bulk import, usage,
access control) and library-first meal ideas. By default it runs on the file-backed library.
To run the same matrix through the Supabase code path against a local Postgres and PostgREST
(needs Docker and a local Postgres), run `tests/local-supabase/start.sh` and follow the
commands it prints.

`npx tsx tests/walkthrough.ts` drives a real browser through Explore, a library recipe, a
missing dish, Recipe Studio approval and the AI-down message, and saves screenshots. It needs
Playwright with Chromium on the machine.

These tests use stand-ins for Cloudflare, the search service and the photo sources. They
prove the app's behaviour, not that your Cloudflare account works. After setting the
Cloudflare variables, search Explore for a dish the library does not have (for example
"Burmese Khow Suey") and confirm a recipe marked "AI · awaiting review" appears.

## Deploy

1. Apply the migrations to the Supabase project.
2. Deploy the app to a host that runs Next.js (Vercel works: `/api/recipes/discover` allows
   up to 120 seconds; check your plan's function time limit). Set the variables from
   `.env.example` there. The secret key, pepper, Cloudflare token and search keys must be
   server-side settings, never `NEXT_PUBLIC_*`.
3. Open the site once. The library is copied into the database on the first request.
4. Sign up with a phone number listed in `ADMIN_PHONES` to open Recipe Studio.
5. On a phone, choose "Add to Home screen" to install it. HTTPS is required for installing
   and for the camera and microphone.

## Project map

```
src/app/                screens (home, explore, recipe/[id], cook/[id], ideas, pantry, snap, missing,
                        leftover, fix, chat, cookbook, profile, studio, onboarding, signin, offline)
src/app/api/recipes/    library: search, list, facets, one recipe, batch, discover, stored photos
src/app/api/studio/     Recipe Studio (admin only)
src/app/api/ai/         assistant routes
src/app/api/auth/       register, login, logout, session (phone + PIN)
src/lib/library/        matching, validation, database access, discovery, photos, admin check
src/lib/ai/             Workers AI client, research, prompts, schemas, usage and limits
src/lib/store.ts        app state (zustand); writes through to localStorage or Supabase
data/library/           recipe source files (and photos.json once photos are fetched)
scripts/                build-library, fetch-photos, reset-pin, make-icons
supabase/migrations/    database schema, indexes, row-level security
tests/                  unit tests, acceptance matrix, local Supabase stand-in
public/sw.js            offline service worker
```
