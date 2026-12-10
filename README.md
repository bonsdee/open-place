# Open Place

Open play pickleball booking. Court owners post open-play sessions. Players join until a session is full, and anyone after that goes on a waitlist. An admin approves courts before they go public.

- **frontend/**: React + Vite (JavaScript), plain CSS, mobile-first
- **backend/**: Spring Boot 3 (Java 17+), Spring Security + JWT, JPA, Postgres (Supabase) or H2 for local dev

---

## Run locally (no database setup)

**Backend** (needs Java 17+ and Maven):
```bash
cd backend
mvn spring-boot:run
```
The API runs at http://localhost:8080/api. It uses the `dev` profile by default: a local H2 file database in `backend/data/`.
A dev admin account is created automatically: **admin@openplace.local / admin12345**

On an empty dev database, sample courts, past and upcoming sessions, and bookings are loaded so the dashboards have data:

| Login | Password | Sees |
|---|---|---|
| `player@demo.local` | `password123` | Player dashboard (Juan) |
| `owner@demo.local` | `password123` | Court owner dashboard (Olivia) |

Set `DEMO_DATA=false` to start empty. Demo data never loads on the `supabase` profile. To reload it, stop the app and delete `backend/data/`.

**Frontend** (needs Node 18+):
```bash
cd frontend
npm install
npm run dev
```
Open http://localhost:5173

## Connect to Supabase

1. In Supabase, open **Project Settings → Database → Connect** and copy the **Session pooler** connection details. The pooler works over IPv4; the direct connection is IPv6-only.
2. Copy `backend/.env.example`, fill in the values, and set them as environment variables:

| Variable | Example |
|---|---|
| `SPRING_PROFILES_ACTIVE` | `supabase` |
| `SUPABASE_DB_URL` | `jdbc:postgresql://aws-0-ap-southeast-1.pooler.supabase.com:5432/postgres?sslmode=require` |
| `SUPABASE_DB_USER` | `postgres.<project-ref>` |
| `SUPABASE_DB_PASSWORD` | your database password |
| `JWT_SECRET` | 32+ random characters (`openssl rand -base64 48`) |
| `FRONTEND_URL` | `https://your-frontend.com` (comma-separate several) |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD` | your super-admin login, created on first start |

3. Start the backend. Tables (`users`, `courts`, `play_sessions`, `bookings`) are created automatically on first run (`ddl-auto: update`).

> Note: the JDBC URL must start with `jdbc:postgresql://`. Supabase shows it as `postgresql://...`, so add the `jdbc:` prefix and move the user/password into their own variables.

On Linux or macOS you can run it with:
```bash
cd backend
export $(grep -v '^#' .env | xargs) && mvn spring-boot:run
```

## Google sign-in

Players and owners can use **Continue with Google** on the login and sign-up pages. The browser gets a signed ID token from Google, and the backend checks it (signature against Google's public keys, audience = your client ID, issuer, expiry, verified email) before issuing the app's own login token. No client secret or redirect URL is needed.

1. Open [Google Cloud Console](https://console.cloud.google.com/) and create a project (or pick one).
2. **APIs & Services → OAuth consent screen**: choose *External*, set the app name to *Open Place*, and add your support email. Scopes: `openid`, `email`, `profile`. While the app is in *Testing*, add your testers' Gmail addresses.
3. **APIs & Services → Credentials → Create credentials → OAuth client ID → Web application.**
   Under **Authorized JavaScript origins**, add:
   - `http://localhost:5173` **and** `http://localhost` (Google needs both for local testing)
   - your live frontend URL, e.g. `https://openplace.example.com`

   You can leave *Authorized redirect URIs* empty.
4. Copy the **Client ID** into both apps:
   - backend: `GOOGLE_CLIENT_ID=...apps.googleusercontent.com`
   - frontend: `VITE_GOOGLE_CLIENT_ID=...apps.googleusercontent.com` (in `frontend/.env`, then restart `npm run dev` or rebuild)
5. Restart both. If either value is missing, the Google button is hidden or the API returns "Google sign-in isn't set up".

How accounts are matched:
- **New Google user:** an account is created. On the sign-up page the selected role (player or court owner) is used; from the login page it defaults to player.
- **Same email as an existing password account:** the Google account is linked to it. For safety, the old password is cleared, because password sign-up never proved the person owned that email. From then on that person signs in with Google, and the login page tells them so if they try their password.
- New columns `users.google_id` and `users.avatar_url` are added automatically on startup, including on Supabase.

## Deploy

- **Backend**: `backend/Dockerfile` builds and runs the jar. Works on Render, Railway, Fly, and similar hosts. Set the environment variables above. `PORT` is respected.
- **Frontend**: `npm run build` → deploy `dist/` as a static site. Set `VITE_API_URL=https://your-api.com/api` at build time. SPA rewrites are included for Netlify/Render (`public/_redirects`) and Vercel (`vercel.json`).

## Pages

- `/`: landing page with live data: a "games today / upcoming" counter, the next 3 sessions with how full they are, animated counts (courts, upcoming sessions, open spots, players), a scrollable "this week" row, a Players / Court owners "how it works" switch, the busiest courts, and an owner sign-up section. The headline rotates through the cities your approved courts are in.
- `/play`: all upcoming sessions, with search and date filters
- `/dashboard` (**player dashboard**): your next game with a live countdown, directions and an "Add to calendar" (.ics) button; games played, hours on court and amount paid; your other upcoming games; suggested sessions (courts and cities you've played at come first); your most-played courts; recent games with paid/unpaid status
- `/owner` (**court owner dashboard**): action alerts (unpaid money from past sessions, full sessions with a waitlist, courts awaiting approval); upcoming fill rate, sessions, money collected this month and unpaid; the next sessions with fill bars and countdowns; payments to follow up; an 8-week "collected per week" chart; per-court stats. Post a new session or add a court from here.
- `/courts`, `/courts/:id`, `/sessions/:id`, `/my-games`, `/owner/...`, `/admin`

## Roles

| Role | Can do |
|---|---|
| Player | Browse sessions/courts, join or leave, join the waitlist when full, see "My games" |
| Court owner | Everything a player can, plus add courts (pending until approved), post/edit/cancel sessions, see the roster with contact info, mark players paid, remove players |
| Admin | Approve/reject/unpublish courts, see stats and all users, manage any court |

Admins are created only from `ADMIN_EMAIL` / `ADMIN_PASSWORD`. Public sign-up offers only Player or Court owner.

## How the waitlist works

- Join when spots are open → **Confirmed**. Join when full → **Waitlisted** with a position number.
- When a confirmed player leaves (or the owner removes them, or raises max players), the first person on the waitlist is moved in automatically.
- Joining locks the session row, so two people can't take the last spot at the same time.
- Players can't join or give up a confirmed spot once a session has started. Times use Asia/Manila (`app.timezone`).

## Payments

Players pay at the venue. The session page shows the fee, and the owner turns on the **Paid** toggle for each player in the roster, which also shows the total collected.

## API overview

```
POST /api/auth/register | /api/auth/login | /api/auth/google      GET|PUT /api/auth/me      GET /api/auth/config
GET  /api/sessions?date=&q=     GET /api/sessions/{id}
POST /api/sessions/{id}/join    POST /api/sessions/{id}/leave     GET /api/me/bookings
GET  /api/courts?q=             GET /api/courts/{id}
GET  /api/stats                 (live numbers for the landing page)
GET  /api/owner/dashboard       (owner KPIs, agenda, unpaid, weekly money collected)

/api/owner  (OWNER, ADMIN)
  GET|POST /courts   GET|PUT|DELETE /courts/{id}   POST /courts/{id}/sessions
  PUT /sessions/{id}   POST /sessions/{id}/cancel   GET /sessions/{id}/roster
  PATCH /bookings/{id}/paid   DELETE /bookings/{id}

/api/admin  (ADMIN)
  GET /stats   GET /users   GET /courts?status=   POST /courts/{id}/approve|reject
```
# open-place
# open_place
