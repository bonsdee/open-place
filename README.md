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
| `owner@demo.local` | `password123` | Court owner dashboard (Olivia), including the "Makati Holiday Open" tournament |

Set `DEMO_DATA=false` to start empty. Demo data and test-mode payments never run on the `supabase` profile. To reload it, stop the app and delete `backend/data/`.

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

## Tournaments (doubles, pay-first)

Court owners host tournaments with one or more **divisions** (e.g. Men's / Women's / Mixed, or by skill level). Each division has its own **entry fee per team** and **team cap**.

**Registering a duo**
1. The captain (logged in) picks a division and enters their partner's name and email (mobile and team name are optional). The partner doesn't need an account.
2. The app **holds the spot for 30 minutes** and sends the captain to **PayMongo checkout** (GCash, Maya, card).
3. **The team only counts as registered after payment is confirmed.** Confirmation comes from PayMongo's signed webhook, or from the app asking PayMongo directly when the captain returns. The "success" redirect on its own is never trusted.
4. If the captain doesn't pay in time, the hold expires (checked every minute) and the spot is released. If they pay late and the division has since filled, the team is flagged **Refund due** for the organizer.
5. Free divisions (fee 0) confirm immediately.

**Running it (owner)**
- **Dashboard → + Tournament** to create one. The manage page shows paid teams with contact details, money collected, teams paying right now, and refunds due.
- **Close registration → Draw bracket** for each division. This is single elimination with a random draw; if the team count isn't a power of 2, the top of the draw gets byes. Tap a match to record the winner and score. The champion is shown when the final is done, and the tournament is marked finished when every division's final is done.
- **Cancel** marks paid teams "Refund due". Refund them in the PayMongo dashboard, then tap **Mark refunded**.

**Rules enforced by the server**
- A captain or partner can only be on one team per division.
- Division caps are respected, including spots held while teams are paying.
- Entry fees can't change after a team has paid.
- Brackets can only be drawn after registration closes and no one is mid-payment.
- A result can't be changed if a later match already depends on it.

### PayMongo setup

1. Create a [PayMongo](https://dashboard.paymongo.com) account and copy your **test secret key** (`sk_test_...`) from **Developers**.
2. Set `PAYMONGO_SECRET_KEY`. Set `PAYMONGO_METHODS` to only the payment methods enabled on your account.
3. **Webhook:** in PayMongo **Developers → Webhooks**, add `https://<your-api-domain>/api/payments/paymongo/webhook` with the event **`checkout_session.payment.paid`**, then copy its secret into `PAYMONGO_WEBHOOK_SECRET`. The webhook needs a public HTTPS URL. On your laptop it won't be reachable, but payments still confirm: the return page and the every-minute expiry check both ask PayMongo directly.
4. `FRONTEND_URL`: the **first** URL is used for PayMongo's success and cancel links. Set it to your real site when deployed.
5. Make a test payment end to end before switching to `sk_live_...`. Going live requires your PayMongo account to be activated.

**No PayMongo key yet?** In local dev (`dev` profile), `PAYMENTS_MOCK=true` is on by default. Registration then goes to a **test checkout page** in the app with a "Pay (test)" button, so you can try the whole flow. No real money moves. Test mode is never on in the `supabase` profile; without a key there, paid registration shows "Online payment isn't set up yet".

> The integration uses PayMongo's Checkout Sessions API (`https://api.paymongo.com/v2`, configurable with `PAYMONGO_API_BASE`). It was tested against a stand-in PayMongo server, not PayMongo itself, so do one real test-mode payment first. If PayMongo's v2 retrieve endpoint gives you trouble, set `PAYMONGO_API_BASE=https://api.paymongo.com/v1`.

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

See **[DEPLOY.md](DEPLOY.md)** for step-by-step instructions on **Render (free) + Supabase**. `render.yaml` sets up both services as a Render Blueprint.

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

Tournaments
GET  /api/tournaments[?q=&past=true]     GET /api/tournaments/{id}     GET /api/tournaments/divisions/{id}/bracket
POST /api/tournaments/divisions/{id}/register  -> { registration, checkoutUrl }
GET  /api/me/registrations   GET /api/registrations/{id}   POST /api/registrations/{id}/refresh | /cancel
POST /api/payments/paymongo/webhook      (PayMongo → us, signature-checked)
/api/owner: GET|POST /tournaments, GET|PUT /tournaments/{id}, POST /tournaments/{id}/close|reopen|cancel,
            POST /registrations/{id}/refunded, POST|DELETE /divisions/{id}/bracket, POST|DELETE /matches/{id}/result

/api/owner  (OWNER, ADMIN)
  GET|POST /courts   GET|PUT|DELETE /courts/{id}   POST /courts/{id}/sessions
  PUT /sessions/{id}   POST /sessions/{id}/cancel   GET /sessions/{id}/roster
  PATCH /bookings/{id}/paid   DELETE /bookings/{id}

/api/admin  (ADMIN)
  GET /stats   GET /users   GET /courts?status=   POST /courts/{id}/approve|reject
```
# open-place
# open_place
