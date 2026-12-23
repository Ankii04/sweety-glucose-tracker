# Sweety

A personal blood glucose journal built with React, Express and PostgreSQL. Pick a date, log a reading in mg/dl, and switch between a single day, the month so far and the previous calendar month.

![Daily report with three readings and one available slot](screenshots/daily.jpg)

[Month-to-date report](screenshots/month.jpg) · [Previous month on mobile](screenshots/mobile.jpg)

## Try it locally

Use a fresh development database and synthetic data. The demo account is public by design.

| Email | Password |
| --- | --- |
| demo@example.com | SweetDemo42! |

With Docker Compose, run `docker compose up --build` from the project root and open http://localhost:3000. Compose starts PostgreSQL, initializes the tables, seeds the demo account and serves the built React client through Express. Stop with `docker compose down`. The database volume persists.

### Run without Docker

Use Node.js 24, npm and a running PostgreSQL server (16 or newer recommended). From a terminal with permission to create a database, run the following.

```sh
git clone https://github.com/Ankii04/sweety-glucose-tracker.git
cd sweety-glucose-tracker
npm ci
cp .env.example .env
createdb -U postgres sweety
```

On Windows PowerShell, use `Copy-Item .env.example .env`. You can also create an empty database called `sweety` in pgAdmin. Edit `DATABASE_URL` in `.env` to match your PostgreSQL credentials. The sample password is only for local development.

```sh
npm run db
npm run seed
npm run build
npm start
```

Open http://localhost:3000. For development, leave the API running and run `npm run client` in a second terminal. Open the URL printed by Vite, normally http://localhost:5173. Vite proxies /api to Express. Rebuild after client changes when serving the compiled app.

The seed creates 63 days of sample data, leaving dinner open on the day of setup. Repeating it leaves an existing demo account unchanged. If you return later, select the original seed date to see those readings.

### Tests

Use a local test database, with the schema and seed steps above completed. Stop the local API before the browser suite so Playwright can start it on the configured port.

```sh
npm test
npm run build
npx playwright install chromium
npm run e2e
```

- The Node and Supertest suite checks calendar boundaries, validation, concurrent writes, pagination, ownership, logout and report recalculation against PostgreSQL.
- The Playwright suite registers a temporary user, checks error messages, edits and deletes a reading, then verifies the demo reports at desktop and phone widths. Test accounts are removed afterwards.
- Set CHROMIUM_PATH only to use an existing Chromium executable. Set CAPTURE=true to refresh the three screenshots using a clean synthetic demo account.

## How it works

The browser sends JSON under /api. Registration hashes passwords with bcrypt. Login issues a seven-day HttpOnly, SameSite=Strict cookie. PostgreSQL stores a digest of the session token. Logout revokes it. All reading queries scope access to the authenticated user.

| Method and path under /api | Purpose |
| --- | --- |
| POST /register | Create an account with name, email and password |
| POST /login, GET /me, POST /logout | Start, inspect or end a session |
| GET /readings?page=1&limit=20 | Newest dates first, up to 100 rows per page |
| POST /readings, PUT /readings/:id | Save a complete reading, e.g. `{"day":"2026-10-15","slot":2,"value":124}` |
| DELETE /readings/:id | Remove an owned reading |
| GET /reports?day=2026-10-15&period=mtd | Return the inclusive range, rows, count, minimum, maximum and average |

Slots 0–3 mean morning (fasting), after breakfast, after lunch and after dinner. Shared validation rejects missing, fractional or out-of-range values and future dates. PostgreSQL enforces the 40–600 limits and a unique combination of user, date and slot. With only four allowed slots, even simultaneous writes cannot create a fifth reading.

## Notes

- All dates use the India calendar (Asia/Kolkata). A date is stored as a PostgreSQL DATE, without a time of day.
- For 15 October 2026, daily covers 15 October, mtd covers 1–15 October and previous covers 1–30 September. The date picker always shows the reference date.
- Summary averages weight every reading equally and display one decimal. The monthly chart plots one mean per recorded day. Missing readings never count as zero. Reports read at most 124 rows in one query.
- This is a local demonstration. Before handling real health records, remove demo access, use HTTPS with SECURE_COOKIE=true, add login throttling and review privacy, retention and backup requirements. With more time I would add per-user time zones and a printable report.
