# SpendWise

**Live demo:** https://spendwise-5gea.onrender.com (free tier, first load after idle can take about a minute)

A full-stack personal finance tracker: log income and expenses, organise them into categories, set monthly
budgets, and see where your money goes through a dashboard, analytics and CSV exports.

Built as a portfolio project by [Sravan Samudrala](https://github.com/sravan793) (first-year B.Tech CS,
Newton School of Technology). It's a learning project, not a production banking product.

**Stack:** React + Vite + TypeScript + Tailwind CSS + Recharts · FastAPI + SQLAlchemy 2 + Pydantic v2 + Alembic · PostgreSQL

---

## Features

- **Auth.** Register, login and logout. Passwords are hashed with bcrypt. A short-lived JWT access token plus a
  refresh token in an httpOnly cookie (see [Auth design](#auth-design)). Protected frontend routes. Every query is
  scoped to the signed-in user, and other users' records return `404`.
- **Dashboard.** Total balance, monthly income, expenses, savings and savings rate, and how much of the monthly
  budget you've used. Charts: income vs expenses (6 months), spending by category (donut), a 12-month trend and
  a weekly expense comparison. Also shows recent transactions, budget alerts and quick actions. Every figure is
  computed on the server from the database, and the charts refetch after any transaction change.
- **Transactions.** Create, edit and delete income and expenses (amount stored as `NUMERIC(12,2)`, must be > 0).
  Search by description or category, filter by type, category and date range, sort, and page through results
  on the server.
- **Categories.** 15 default categories are created for each new user. You can also create, rename, recolour and
  re-icon your own. Names are unique per user (case-insensitive). Deleting a category that still has
  transactions asks you where to move them.
- **Budgets.** One overall monthly budget plus per-category budgets, with progress bars. A warning shows at ≥ 80%
  and an alert when a budget is exceeded. You can copy last month's budgets.
- **Analytics.** Pick a date range (3M / 6M / 12M / YTD / custom) to see a monthly report table, income vs
  expense comparison, spending and income by category, a savings trend (monthly and cumulative), your highest
  expense category and your largest expense.
- **CSV export.** Export all transactions, the filtered transactions, or a monthly report. Exports are streamed
  with `StreamingResponse` and guarded against spreadsheet formula injection.
- **Profile.** Edit your name and email, change your password (the current one is verified, and other sessions
  are signed out), choose a currency (INR default, USD, EUR, GBP), and switch between dark and light themes. The
  theme is saved to your account and to localStorage.
- **UI.** Dark theme by default with glassmorphism cards and a violet/blue accent, set in Inter. On mobile the
  sidebar becomes a bottom nav with a floating "add" button. Includes loading skeletons, empty states and toasts
  for errors.

## Screenshots

Captured from a local run with the demo-only seed data.

| Dashboard (dark) | Dashboard (light) |
|---|---|
| ![Dashboard](docs/screenshots/dashboard.png) | ![Dashboard light](docs/screenshots/dashboard-light.png) |
| Transactions | Budgets |
| ![Transactions](docs/screenshots/transactions.png) | ![Budgets](docs/screenshots/budgets.png) |
| Analytics | Mobile |
| ![Analytics](docs/screenshots/analytics.png) | ![Mobile](docs/screenshots/mobile.png) |

## Project structure

```
spendwise/
├── backend/
│   ├── app/
│   │   ├── api/            # FastAPI routers (auth, users, categories, transactions, budgets, reports) + deps
│   │   ├── core/           # settings (env), security (bcrypt, JWT), exceptions
│   │   ├── db/             # declarative base, engine/session
│   │   ├── models/         # SQLAlchemy models: User, Category, Transaction, Budget
│   │   ├── schemas/        # Pydantic v2 request/response models
│   │   ├── services/       # business logic, aggregations, reports, CSV export
│   │   └── main.py         # app factory, CORS, error handlers
│   ├── alembic/            # migrations (0001_initial)
│   ├── scripts/seed_demo.py# DEMO ONLY sample-data seeder
│   ├── tests/              # pytest suite
│   ├── requirements.txt / requirements-dev.txt
│   ├── Dockerfile
│   └── .env.example
├── frontend/
│   ├── src/
│   │   ├── components/     # ui/ (kit), layout/ (shell, guards), charts/, transactions/
│   │   ├── context/        # Auth, Theme, Toast, Data (refetch on change)
│   │   ├── hooks/          # useApi, useDebounce, useMoney, useChartTheme
│   │   ├── lib/            # formatting, icons, download helpers
│   │   ├── pages/          # Dashboard, Transactions, Categories, Budgets, Analytics, Profile, Login, Register
│   │   ├── services/       # axios client + typed API wrappers
│   │   └── types/
│   ├── Dockerfile + nginx.conf
│   └── .env.example
├── docs/API.md
├── docker-compose.yml
└── LICENSE (MIT)
```

## Getting started

### Option A: Docker Compose

Requires Docker with the Compose plugin.

```bash
cp backend/.env.example backend/.env
# edit backend/.env and set JWT_SECRET_KEY to a long random value:
#   python -c "import secrets; print(secrets.token_urlsafe(48))"
docker compose up --build
```

- Frontend: http://localhost:5173 (nginx serves the build and proxies `/api` to the backend)
- API: http://localhost:8000, docs at http://localhost:8000/docs
- The backend container runs `alembic upgrade head` on start. Compose overrides `DATABASE_URL` to point at the `db` service.

### Option B: Manual setup

Requires Python 3.11+ (developed on 3.12), Node 18+ (developed on 22) and PostgreSQL 14+.

**1. Database**

```bash
# Using the compose file for just Postgres:
docker compose up -d db
# or create a database yourself:
createuser -P spendwise && createdb -O spendwise spendwise
```

**2. Backend**

```bash
cd backend
python -m venv .venv && source .venv/bin/activate   # Windows: .venv\Scripts\activate
pip install -r requirements-dev.txt
cp .env.example .env            # set DATABASE_URL and JWT_SECRET_KEY
alembic upgrade head            # create the schema
uvicorn app.main:app --reload   # http://localhost:8000/docs
```

**3. Frontend**

```bash
cd frontend
cp .env.example .env
npm install
npm run dev                     # http://localhost:5173 (proxies /api to :8000)
```

**Optional demo data (demo only).** This creates `demo@spendwise.dev` / `Demo1234` with about 6 months of
randomly generated sample transactions. Don't run it against a real database.

```bash
cd backend && python -m scripts.seed_demo          # --reset to recreate
```

## Migrations

```bash
cd backend
alembic upgrade head                              # apply all migrations
alembic downgrade -1                              # roll back one
alembic revision --autogenerate -m "describe change"   # after editing models
alembic check                                     # verify models and migrations are in sync
```

Alembic reads `DATABASE_URL` from the environment or `.env`. `postgresql://` URLs are rewritten to use the psycopg 3 driver.

## Database schema

| Table | Key columns | Constraints and indexes |
| --- | --- | --- |
| `users` | name, email, hashed_password, currency, theme, token_version | unique email; currency/theme check constraints |
| `categories` | user_id → users, name, type, color, icon, is_default | FK `ON DELETE CASCADE`; unique `(user_id, lower(name))`; type check |
| `transactions` | user_id → users, category_id → categories, type, amount `NUMERIC(12,2)`, description, date | user FK `CASCADE`, category FK `RESTRICT`; `amount > 0`; indexes `(user_id, date)`, `(user_id, category_id)` |
| `budgets` | user_id → users, category_id → categories (NULL = overall), year, month, amount | FKs `CASCADE`; `amount > 0`; month 1–12; partial unique indexes for one budget per user/category/month, and one overall budget per user/month |

All tables have `created_at` and `updated_at` timestamps.

## Auth design

- **Access token.** A JWT (HS256), valid for 15 minutes by default. It's returned in the JSON response and kept
  **in memory only** on the frontend (never in localStorage), then sent as `Authorization: Bearer …`.
- **Refresh token.** A JWT valid for 7 days, set as an **httpOnly** cookie scoped to `/api/auth`, so JavaScript
  can't read it. `SameSite=Lax` by default, and `Secure` is configurable through `COOKIE_SECURE`. On page load,
  and whenever a request gets a `401`, the client calls `POST /api/auth/refresh` once (concurrent 401s share one
  call) and retries.
- **Revocation.** Both tokens carry the user's `token_version`. Logout and password changes increment it, which
  immediately invalidates every access and refresh token issued before.
- **CSRF.** The cookie is only sent to `/api/auth/*`. With `SameSite=Lax`, cross-site POSTs don't carry it. All
  data endpoints need the bearer header, which another site can't attach.
- In development the Vite proxy (and in Docker, nginx) serves the API on the same origin as the app. To host the
  API on a different site, set `COOKIE_SAMESITE=none`, `COOKIE_SECURE=true` and `CORS_ORIGINS`.

## Testing

```bash
cd backend
pytest                                                    # in-memory SQLite (quick)
TEST_DATABASE_URL=postgresql+psycopg://user:pass@localhost:5432/spendwise_test pytest   # real Postgres
```

32 tests cover registration, login, refresh, logout revocation, profile and password changes, isolation between
two users (read, update, delete, cross-user category use, aggregates, exports), transaction CRUD, validation,
filters, search, sorting and pagination, category rules, budget status thresholds, copying and cascades,
dashboard and analytics math, and CSV output. The PostgreSQL run uses a separate, disposable database: tables
are created and dropped by the suite.

Frontend checks: `npm run typecheck` and `npm run build`. There are no frontend unit tests yet.

## API

See **[docs/API.md](docs/API.md)** for every endpoint, or run the backend and open **http://localhost:8000/docs**.

## Known limitations

- **No rate limiting** on login and register. Add it (for example at the reverse proxy) before exposing the app publicly.
- **Logout is global.** Revocation uses a per-user token version, so logging out signs out every device. There's
  no per-device session list or refresh-token reuse detection.
- **Currency is display-only.** Changing it changes formatting, not amounts. There's no FX conversion.
- **"Today" comes from the server's date** (weekly analysis and analytics defaults), not the browser's time zone.
- **No recurring transactions, receipt uploads, multi-account wallets or bank sync.**
- **No CI pipeline, no frontend tests, no deployment config** beyond Docker Compose.

## License

[MIT](LICENSE) © 2026 Sravan Samudrala

## Deploy (single service)

The root `Dockerfile` builds the React app and serves it from FastAPI, so the API and the UI share one origin and the refresh cookie works without cross-site settings. `render.yaml` deploys it on Render's free plan; set `DATABASE_URL` to any PostgreSQL database (for example a free Neon database). Migrations run on start.
