# Deploying Open Place (Render + Supabase, all free)

```
Browser ──► open-place-web (Render static site, React)
              │  VITE_API_URL
              ▼
           open-place-api (Render free web service, Spring Boot in Docker, Singapore)
              │  Session pooler (IPv4)
              ▼
           Supabase Postgres (free)
```

Takes about 30 minutes. Do the steps in order.

---

## 1. Push the code to GitHub

```bash
cd ~/Projects/open-place
git push
```

## 2. Supabase: create the database

1. Sign up at **supabase.com** → **New project**.
   - Name: `open-place`. Region: **Southeast Asia (Singapore)**.
   - Set a strong **database password** and save it in your password manager.
2. When the project is ready, click **Connect** (top bar), choose **Session pooler**, and note:
   - **Host**, like `aws-0-ap-southeast-1.pooler.supabase.com`
   - **User**, like `postgres.abcdefghijklmnop`
3. Build the JDBC URL (add `jdbc:` in front and `?sslmode=require` at the end):
   ```
   jdbc:postgresql://<host>:5432/postgres?sslmode=require
   ```
   Use the **Session pooler**, not "Direct connection". The direct connection is IPv6-only and won't work from Render.

You don't create any tables. The app creates them on first start.

## 3. Render: create both services from the Blueprint

1. Sign up at **render.com** with **GitHub**, and give Render access to `bonsdee/open-place`.
2. **New → Blueprint** → pick the repo. Render reads `render.yaml` and shows two services: `open-place-api` and `open-place-web`.
3. Fill in the values it asks for:

| Service | Key | Value |
|---|---|---|
| api | `SUPABASE_DB_URL` | the JDBC URL from step 2 |
| api | `SUPABASE_DB_USER` | `postgres.<project-ref>` |
| api | `SUPABASE_DB_PASSWORD` | your database password |
| api | `FRONTEND_URL` | `https://open-place-web.onrender.com` |
| api | `ADMIN_EMAIL` / `ADMIN_PASSWORD` | your super-admin login (created on first start) |
| api | `GOOGLE_CLIENT_ID`, `PAYMONGO_SECRET_KEY`, `PAYMONGO_WEBHOOK_SECRET` | **leave blank for now** (steps 5 and 6) |
| web | `VITE_API_URL` | `https://open-place-api.onrender.com/api` |
| web | `VITE_GOOGLE_CLIENT_ID` | leave blank for now |

`JWT_SECRET` is generated automatically.

4. Click **Apply**. The API's first Docker build takes about 5–10 minutes; the site takes about 1 minute.

> **If Render gives a service a different URL** (because the name is taken, e.g. `open-place-api-x1y2.onrender.com`), copy the real URLs from each service's page, then:
> - set `FRONTEND_URL` on the api service to the real site URL (it redeploys by itself), and
> - set `VITE_API_URL` on the web service to the real API URL + `/api`, then **Manual Deploy → Clear build cache & deploy**. Frontend settings are baked in at build time, so a rebuild is needed.

## 4. Check it works

- `https://open-place-api.onrender.com/api/health` → `{"status":"ok"}`
- Open `https://open-place-web.onrender.com`, log in with your admin email, then sign up a test court owner and a player.
- **Admin → To review → Approve** the owner's court, post a session, and join it as the player.

## 5. Google sign-in (optional)

1. Follow "Google sign-in" in the README to create an OAuth **Web** client.
   **Authorized JavaScript origins:** `https://open-place-web.onrender.com`. Add `http://localhost:5173` and `http://localhost` too if you also develop locally.
2. Render → **open-place-api → Environment** → `GOOGLE_CLIENT_ID` = the client ID.
3. Render → **open-place-web → Environment** → `VITE_GOOGLE_CLIENT_ID` = the same ID → **Clear build cache & deploy**.

## 6. Tournament payments: PayMongo **test mode**

1. Sign up at **dashboard.paymongo.com**. Stay in **Test mode**.
2. **Developers → API keys** → copy the **secret key** (`sk_test_...`) into `PAYMONGO_SECRET_KEY` on **open-place-api**.
3. **Developers → Webhooks → Create**:
   - URL: `https://open-place-api.onrender.com/api/payments/paymongo/webhook`
   - Event: **`checkout_session.payment.paid`**
   - Copy the webhook's **secret key** into `PAYMONGO_WEBHOOK_SECRET` on **open-place-api**.
4. If your account doesn't have GCash, Maya and card all enabled, set `PAYMONGO_METHODS` to only the ones it has.
5. Test it: as an owner, create a tournament with a paid division. As a player, **Register duo → Continue to payment**, pay with PayMongo's test GCash or test card, and check that you land on "You're registered!". Then check that **Paid teams** and **Collected** went up on the owner's tournament page.

**Going live later:** activate your PayMongo account, create a **live** webhook with the same URL and event, swap in `sk_live_...` and the live webhook secret, and do one small real payment.

---

## Free-tier things to know

- **The API sleeps after ~15 minutes with no visitors.** The next visit takes about a minute while it wakes; the site shows its loading state meanwhile. To keep it awake, a free monitor (e.g. UptimeRobot or cron-job.org) can call `/api/health` every 10 minutes. One service running all month fits inside Render's free 750 instance-hours.
- While the API sleeps, expired payment holds aren't swept, but spot counts stay correct because holds are checked by time. PayMongo webhooks wake the API (and retry if needed), and the payment return page also checks with PayMongo directly.
- **Supabase free projects pause after a week with no activity.** Restore them from the Supabase dashboard. Regular use, or the uptime monitor above, keeps it active.
- **Every `git push` to `main` redeploys** both services automatically.

## Troubleshooting

| Symptom | Fix |
|---|---|
| API logs: `Connection refused` / `Network is unreachable` | You used the Direct connection host. Use the **Session pooler** host and the `postgres.<ref>` user. |
| API logs: `password authentication failed` | Wrong `SUPABASE_DB_PASSWORD` (reset it in Supabase → Database settings). |
| Site loads but every request fails / CORS error in the browser console | `FRONTEND_URL` on the API must exactly match the site URL (https, no trailing slash). |
| Site calls `localhost:8080` | `VITE_API_URL` was empty at build time. Set it, then Clear build cache & deploy. |
| Google button missing | `VITE_GOOGLE_CLIENT_ID` not set on the web service (rebuild after setting). |
| Google popup says "origin not allowed" | Add the exact site URL to Authorized JavaScript origins in Google Cloud. |
| "Online payment isn't set up yet" | `PAYMONGO_SECRET_KEY` is empty on the API service. |
| Payment done but team stays "Awaiting payment" | Check the webhook URL and secret in PayMongo, and the API logs for `Rejected PayMongo webhook`. Opening the tournament page as the captain also re-checks with PayMongo. |
