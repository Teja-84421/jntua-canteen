# JNTUA Campus Canteen – Smart Pre-ordering System

**Status:** Stage 1 (Django REST backend) ✅ · Stage 2 (PostgreSQL) ✅ · Stage 3 (React + TypeScript frontend) ✅ — see *Known limitations* in `docs/frontend.md` for what is partial or pending.

Students pre-order food, pick a pickup slot, pay (Razorpay test mode) and collect with a one-time QR code.
Canteen admins manage menu, stock, orders, slots and sales; super admins manage the platform.

---

## 1. Install PostgreSQL on Windows

1. Download the installer from <https://www.postgresql.org/download/windows/> (EDB installer, version 15 or 16).
2. Run it. Keep the defaults (port **5432**, tools: *PostgreSQL Server*, *pgAdmin 4*, *Command Line Tools*).
3. When asked, set a password for the `postgres` superuser and **remember it**.
4. Finish the installer (you can skip Stack Builder).
5. Add the tools to PATH if `psql` is not found: add `C:\Program Files\PostgreSQL\16\bin` to *Environment Variables → Path*, then open a new terminal.
6. Check: `psql --version`

## 2. Create the database and a dedicated user

Open a terminal and connect as the superuser (it asks for the password from step 3):

```bash
psql -U postgres
```

Then run (change the password!):

```sql
CREATE USER canteen_user WITH PASSWORD 'choose-a-strong-password';
CREATE DATABASE jntua_canteen OWNER canteen_user;
ALTER USER canteen_user CREATEDB;   -- lets the test runner create a temporary test database
\q
```

Check it works: `psql -h localhost -U canteen_user -d jntua_canteen` (type `\q` to leave).

> **Using Neon instead?** Create a project at <https://neon.tech>, copy host / database / user / password from its connection details,
> put them in `.env`, and set `DB_SSLMODE=require`.

## 3. Configure the backend

```bash
cd backend
python -m venv .venv
.venv\Scripts\activate                 # macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
copy .env.example .env                 # macOS/Linux: cp .env.example .env
```

Edit `backend/.env` (never commit it — it is in `.gitignore`):

| Variable | Meaning |
|---|---|
| `DJANGO_SECRET_KEY` | long random string (required when `DJANGO_DEBUG=False`) |
| `DJANGO_DEBUG` | `True` for local development |
| `DB_NAME` / `DB_USER` / `DB_PASSWORD` | the values from step 2 |
| `DB_HOST` / `DB_PORT` | `localhost` / `5432` |
| `DB_SSLMODE` | `prefer` locally, `require` for Neon |
| `RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET` | Razorpay **test** keys; leave empty to use the built-in mock gateway |

If a database variable is missing, Django stops with a message naming it — it never falls back to another database.

## 4. Create the tables and run the server

```bash
python manage.py migrate               # creates all tables, constraints and indexes
python manage.py seed_demo             # optional: demo users, menu, stock, tomorrow's slots (DEBUG only, safe to re-run)
python manage.py runserver
```

- Swagger UI: <http://127.0.0.1:8000/api/docs/> · OpenAPI file: `docs/openapi.yml`
- Demo logins (password `Demo@12345`): `student@jntua.local`, `canteen@jntua.local`, `superadmin@jntua.local`
- Own super admin: `python manage.py createsuperuser`
- Cancel unpaid orders after the payment window (run every few minutes in production): `python manage.py expire_unpaid_orders`

## 5. Run the tests

```bash
cd backend
python -m pytest                              # everything (about 1 minute)
python -m pytest tests/test_database.py       # constraints, roles, snapshots, query counts
python -m pytest tests/test_concurrency.py    # simultaneous orders / scans / payments on real PostgreSQL
```

pytest automatically creates and drops a temporary database called `test_<DB_NAME>` — your real data is never touched
(that is why `canteen_user` needs `CREATEDB`).

## 6. Run the frontend (React + TypeScript + Vite)

Requires Node.js 20 or newer. Open a **second terminal** (keep the backend running in the first):

```bash
cd frontend
npm install
copy .env.example .env        # macOS/Linux: cp .env.example .env   (only needed if the API is not on http://127.0.0.1:8000/api/v1)
npm run dev                   # http://localhost:5173
```

`VITE_API_BASE_URL` (in `frontend/.env`) points to the Django API. The backend already allows the origin `http://localhost:5173`
(`CORS_ALLOWED_ORIGINS`); if you serve the frontend elsewhere, add that origin to `backend/.env`.

Log in with the demo users from `seed_demo` (password `Demo@12345`):

| Role | Email | Lands on |
|---|---|---|
| Student | `student@jntua.local` (or register a new one) | `/` |
| Canteen admin | `canteen@jntua.local` | `/admin` |
| Super admin | `superadmin@jntua.local` | `/super` |

Frontend commands: `npm test` (Vitest), `npm run lint`, `npm run typecheck`, `npm run build`, `npm run preview`.

### Run everything together (summary)

```bash
# terminal 1 – backend (PostgreSQL must be running and backend/.env filled in)
cd backend && .venv\Scripts\activate && python manage.py migrate && python manage.py seed_demo && python manage.py runserver
# terminal 2 – frontend
cd frontend && npm install && npm run dev
```
Open <http://localhost:5173>. With no Razorpay keys the backend runs its development payment gateway (clearly labelled "Test mode" in the UI).

### End-to-end check (optional)
`frontend/e2e/run_e2e.py` drives a real browser through the whole journey (register → order → pay → admin prepares → QR pickup → super admin)
against the running backend and frontend (`pip install playwright opencv-python-headless numpy && playwright install chromium`,
backend seeded with `seed_demo`, frontend built with `npm run build && npm run preview -- --port 5173`).
It writes to the database you point it at, so use a throw-away database.

## Order lifecycle

```
PENDING_PAYMENT --(server-verified payment)--> CONFIRMED --> PREPARING --> READY --(QR scan)--> COMPLETED
      |                                            |             |
      +------------- CANCELLED <-------------------+-------------+
```

## Documentation

- `docs/architecture.md` – structure and design rules
- `docs/database-schema.md` – ER diagram, constraints, indexes, concurrency design
- `docs/database-operations.md` – backup, recovery, migrations, performance notes
- `docs/api-documentation.md` – endpoint summary (full detail in Swagger)
- `docs/frontend.md` – frontend structure, API integration, payment flow, known limitations
