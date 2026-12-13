# HelpDesk – IT Support Ticket Management System

A full-stack web app where employees report IT problems and support staff track, assign and resolve them.

| Layer | Technology |
|---|---|
| Frontend | React 18 + Vite, React Router, Axios, Recharts, lucide-react, custom CSS |
| Backend | Python Flask, Flask-SQLAlchemy, Flask-Migrate, Flask-JWT-Extended, Flask-Bcrypt, Flask-CORS |
| Database | PostgreSQL (driver: `psycopg` v3) |
| Hosting | Render (Static Site + Web Service + PostgreSQL) |

## Features

- **Auth**: register, log in and log out with JWT tokens; bcrypt password hashing; sessions expire after 12 h by default.
- **Three roles**, enforced **on the server** for every request:

  | Role | Can do |
  |---|---|
  | Employee | Create tickets; see **only their own** tickets; comment; edit their ticket while it is still *Open* |
  | Support Agent | See **only tickets assigned to them**; change status and priority; add a resolution note; comment |
  | Admin | See everything; assign tickets; manage users and roles; view reports |

- **Tickets**: unique numbers (`HD-1001`, …), categories, priorities, statuses, search, filters and sorting, comments, and a full status history.
- A ticket **cannot be marked Resolved without a resolution note**.
- **Dashboards**: an employee dashboard and a support dashboard with a category pie chart.
- **Reports**: tickets by status, category and priority, plus a 30-day trend of created vs. resolved tickets. All numbers come from the database.
- **Responsive**: works on desktop, tablet and phone. On small screens the sidebar becomes a slide-out menu and tables become cards.

---

## 1. Prerequisites (Windows)

Install these first:

1. **VS Code**: https://code.visualstudio.com
2. **Python 3.11 or newer** (tested with 3.13): https://www.python.org/downloads/. During setup, **tick "Add python.exe to PATH"**.
3. **Node.js 20 LTS or newer** (tested with 22): https://nodejs.org
4. **PostgreSQL 14 or newer** (tested with 16): https://www.postgresql.org/download/windows/. Remember the password you choose for the `postgres` user. The installer also installs **pgAdmin**.
5. **Git**: https://git-scm.com

Check them in a new terminal:

```bash
python --version
node --version
npm --version
psql --version
```

> If `psql` is "not recognized", add `C:\Program Files\PostgreSQL\16\bin` to your PATH, or create the database with pgAdmin (step 3).

## 2. Open the project

1. Extract `HelpDesk-IT-Support-System.zip`, for example to `C:\Projects\HelpDesk`.
2. In VS Code: **File → Open Folder…** and choose the `HelpDesk` folder (the one that contains `frontend` and `backend`).
3. Open a terminal: **Terminal → New Terminal**.

## 3. Create the database

**Option A: psql** (enter your postgres password when asked):

```bash
psql -U postgres -c "CREATE DATABASE helpdesk;"
```

**Option B: pgAdmin**: right-click **Databases → Create → Database…**, name it `helpdesk`, then save.

## 4. Backend setup (Flask API)

In the VS Code terminal:

```bash
cd backend
python -m venv venv
```

Activate the virtual environment.

- **PowerShell**:

  ```bash
  venv\Scripts\Activate.ps1
  ```

  If PowerShell says "running scripts is disabled", run this once and try again:

  ```bash
  Set-ExecutionPolicy -Scope CurrentUser RemoteSigned
  ```

- **CMD**:

  ```bash
  venv\Scripts\activate.bat
  ```

- **macOS/Linux**:

  ```bash
  source venv/bin/activate
  ```

You should now see `(venv)` at the start of the prompt. Install the dependencies:

```bash
pip install -r requirements.txt
```

Create your `.env` file from the example:

```bash
copy .env.example .env
```

(On macOS/Linux, use `cp` instead of `copy`.) Open `backend/.env` and set:

- `DATABASE_URL=postgresql://postgres:YOUR_PASSWORD@localhost:5432/helpdesk`
- `JWT_SECRET_KEY=`: paste the output of this command:

  ```bash
  python -c "import secrets; print(secrets.token_hex(32))"
  ```

Create the tables with the included migrations:

```bash
flask db upgrade
```

Create **your own admin account** (it asks for name, email and password):

```bash
flask create-admin
```

**Optional:** load demo users and tickets so the dashboards have data:

```bash
flask seed-demo
```

Demo accounts (all use the password `Password123`):

| Email | Role |
|---|---|
| admin@helpdesk.local | Admin |
| agent@helpdesk.local, agent2@helpdesk.local | Support Agent |
| employee@helpdesk.local, employee2@helpdesk.local | Employee |

> Never run `seed-demo` on your production database. These passwords are public.

Start the API:

```bash
python run.py
```

Open http://localhost:5000/api/health. You should see `{"status": "ok", "database": "ok"}`. Leave this terminal running.

## 5. Frontend setup (React)

Open a **second** terminal (the **+** button in the terminal panel):

```bash
cd frontend
copy .env.example .env
npm install
npm run dev
```

Open **http://localhost:5173** and log in.

`frontend/.env` holds only `VITE_API_URL=http://localhost:5000`. Every `VITE_` variable is visible to anyone using the site, so never put secrets there.

## 6. Run the tests

With the backend `venv` active:

```bash
cd backend
python -m pytest -v
```

The 27 automated tests use a temporary in-memory SQLite database, so your real data is never touched. They cover registration and login, password hashing, ticket ownership, role permissions, validation, history and dashboard counts. For things to check by hand in the browser, see [`docs/TESTING.md`](docs/TESTING.md).

**Postman**: import `docs/HelpDesk.postman_collection.json`, run **Auth → Login** (it saves the token automatically), then try the other requests.

---

## Project structure

```
HelpDesk/
├── backend/
│   ├── app/
│   │   ├── __init__.py        # create_app(): config, extensions, error handlers, CLI commands
│   │   ├── extensions.py      # db, migrate, jwt, bcrypt, cors
│   │   ├── models.py          # User, Ticket, Comment, TicketHistory + allowed values
│   │   ├── seed.py            # demo data (only via `flask seed-demo`)
│   │   ├── routes/
│   │   │   ├── auth.py        # /api/auth/*
│   │   │   ├── tickets.py     # /api/tickets/* (role + ownership checks live here)
│   │   │   ├── users.py       # /api/users/*
│   │   │   └── dashboard.py   # /api/dashboard/stats
│   │   └── utils/
│   │       ├── decorators.py  # roles_required(), error()
│   │       └── validation.py  # email / password rules
│   ├── migrations/            # Alembic migrations (flask db upgrade)
│   ├── tests/                 # pytest suite
│   ├── config.py              # reads environment variables
│   ├── run.py                 # entry point (python run.py / gunicorn run:app)
│   ├── requirements.txt
│   └── .env.example
├── frontend/
│   ├── public/favicon.svg
│   ├── src/
│   │   ├── components/        # Layout, Sidebar, Navbar, StatCard, StatusBadge, TicketTable, ...
│   │   ├── context/           # AuthContext (login state), ToastContext (notifications)
│   │   ├── pages/             # Login, Register, Dashboard, AdminDashboard, MyTickets, CreateTicket,
│   │   │                      # TicketDetails, AssignTickets, Users, Reports, Profile, NotFound
│   │   ├── services/          # api.js (Axios + endpoints), constants, format helpers, useApi hook
│   │   ├── App.jsx            # routes
│   │   ├── main.jsx
│   │   └── index.css          # the whole design system
│   ├── package.json
│   └── .env.example
├── docs/
│   ├── HelpDesk.postman_collection.json
│   └── TESTING.md
├── render.yaml                # Render Blueprint (optional one-click deploy)
├── .gitignore
└── README.md
```

## API reference

All endpoints return JSON. Errors always look like `{"error": "message", "details": {"field": "message"}}`. Protected endpoints need the header `Authorization: Bearer <token>`.

| Method | Endpoint | Who | Purpose |
|---|---|---|---|
| GET | `/api/health` | public | API + database check |
| POST | `/api/auth/register` | public | Create an **employee** account → `{token, user}` |
| POST | `/api/auth/login` | public | Log in → `{token, user}` |
| GET | `/api/auth/me` | any | Current user |
| PUT | `/api/auth/me` | any | Change own name / password (`current_password`, `new_password`) |
| POST | `/api/tickets` | any | Create a ticket (`title, description, category, priority`) |
| GET | `/api/tickets` | any | List visible tickets. Query: `q, status, priority, category, assigned` (admin), `sort, order, limit` |
| GET | `/api/tickets/<id>` | owner / assignee / admin | Ticket + comments + history |
| PUT | `/api/tickets/<id>` | role-dependent | Employee: `title, description, category` (Open only). Agent: `status, priority, resolution_note`. Admin: all of these + `assigned_to` |
| GET | `/api/tickets/<id>/comments` | owner / assignee / admin | List comments |
| POST | `/api/tickets/<id>/comments` | owner / assignee / admin | Add a comment (`message`) |
| GET | `/api/tickets/<id>/history` | owner / assignee / admin | Status / assignment history |
| GET | `/api/dashboard/stats` | any | Counts, charts and recent tickets, scoped to the user's role |
| GET | `/api/users/agents` | agent, admin | Active agents/admins with their open-ticket workload |
| GET | `/api/users` | admin | All users (`?role=`, `?q=`) |
| POST | `/api/users` | admin | Create a user with any role |
| PUT | `/api/users/<id>` | admin | Change `name`, `role`, `is_active` |

Status codes: `200` OK, `201` created, `400` validation error, `401` not logged in or token expired, `403` not allowed, `404` not found, `409` email already registered.

Design decisions you should know about:

- **Someone else's ticket returns `404`, not `403`.** That way nobody can discover which ticket IDs exist.
- **There is no DELETE for tickets.** Close them instead, so the audit history stays intact. Users are **deactivated** rather than deleted, for the same reason.
- **Self-registration always creates an employee.** Admins are created only with `flask create-admin` or by another admin.
- **Deactivating an agent, or demoting them to employee, un-assigns their unresolved tickets** so nothing gets stuck.

## Database

| Table | Key columns |
|---|---|
| `users` | id, name, email (unique), password_hash, role, is_active, created_at |
| `tickets` | id, ticket_number (unique, `HD-` + 1000 + id), title, description, category, priority, status, resolution_note, created_by → users, assigned_to → users (nullable), created_at, updated_at |
| `comments` | id, ticket_id → tickets, user_id → users, message, created_at |
| `ticket_history` | id, ticket_id → tickets, changed_by → users, old_status, new_status, note, changed_at |

Indexes are defined on every foreign key and on the commonly filtered columns (status, priority, category, created_at).

**Changing the schema:**

1. Edit `models.py`.
2. Generate a migration:

   ```bash
   flask db migrate -m "describe change"
   ```

3. **Read the generated file** in `migrations/versions/`.
4. Apply it:

   ```bash
   flask db upgrade
   ```

5. Commit the migration file.

---

## Deploying to Render

> **Free plans change, so check https://render.com/pricing first.** At the time of writing, free web services spin down after about 15 minutes idle (the first request then takes 30–60 s), and **free Render PostgreSQL databases expire after a limited period (30 days) unless upgraded**. Don't keep real data on a free database.

First push the project to GitHub. `.gitignore` already keeps out `.env`, `venv` and `node_modules`. In the `HelpDesk` folder:

```bash
git init
```

```bash
git add .
```

```bash
git commit -m "HelpDesk initial version"
```

Then create an empty repository on github.com and run the two commands GitHub shows you (`git remote add origin …` and `git push -u origin main`).

### Option A: Blueprint (uses `render.yaml`)

1. In the Render Dashboard, choose **New → Blueprint** and select your repository.
2. Render creates `helpdesk-db`, `helpdesk-api` and `helpdesk-web`. It asks for the two `sync: false` values:
   - `FRONTEND_URL`: leave a placeholder for now.
   - `VITE_API_URL`: leave a placeholder for now.
3. When it finishes, copy both URLs from the dashboard. Then fill in the real values and redeploy:
   1. **helpdesk-api → Environment**: set `FRONTEND_URL=https://helpdesk-web-xxxx.onrender.com` (no trailing slash), then save. The service redeploys.
   2. **helpdesk-web → Environment**: set `VITE_API_URL=https://helpdesk-api-xxxx.onrender.com`, then save. Then click **Manual Deploy → Clear build cache & deploy**. Vite bakes this value in at build time, so it **must be rebuilt**.

### Option B: Manual setup

**A. PostgreSQL**

1. **New → PostgreSQL**.
2. Name it `helpdesk-db` and pick the same region you will use for the API.
3. Create it, then copy the **Internal Database URL**.

**B. Flask Web Service**: **New → Web Service**, choose your repository, then use these settings:

| Setting | Value |
|---|---|
| Root Directory | `backend` |
| Runtime | Python |
| Build Command | `pip install -r requirements.txt` |
| Start Command | `flask db upgrade && gunicorn run:app` |
| Health Check Path | `/api/health` |

Environment variables:

| Key | Value |
|---|---|
| `DATABASE_URL` | the Internal Database URL. `postgres://` and `postgresql://` are both handled in `config.py` |
| `JWT_SECRET_KEY` | output of `python -c "import secrets; print(secrets.token_hex(32))"` |
| `FRONTEND_URL` | your static site URL, e.g. `https://helpdesk-web.onrender.com`. Use commas for several |
| `FLASK_APP` | `run.py` |
| `PYTHON_VERSION` | e.g. `3.13.4` (any version Render supports, 3.11+) |

**C. React Static Site**: **New → Static Site**, same repository, then use these settings:

| Setting | Value |
|---|---|
| Root Directory | `frontend` |
| Build Command | `npm install && npm run build` |
| Publish Directory | `dist` |
| Environment variable | `VITE_API_URL=https://<your-api>.onrender.com` |

Then go to **Redirects/Rewrites** and add: Source `/*`, Destination `/index.html`, Action **Rewrite**. Without it, refreshing a page like `/tickets/5` gives a 404.

### After deploying

1. **Create your admin.** Open the API service → **Shell** tab and run:

   ```bash
   flask create-admin
   ```

   (The Shell tab may require a paid instance. If it isn't available, run the command **on your own computer** with `DATABASE_URL` in `backend/.env` temporarily set to the **External** Database URL, then remove it again.)
2. **Live test.**
   1. Open the site.
   2. Register an employee and create a ticket.
   3. Log in as the admin, assign the ticket to an agent (create one under **Users**) and change its status.
   4. Refresh the page and confirm the data is still there.
3. **Migrations.** `flask db upgrade` runs on every deploy (it's in the start command), so new migration files you commit are applied automatically.
4. **Logs.** Each service has a **Logs** tab. If the site says "Cannot reach the server", check:
   1. that `VITE_API_URL` is right and the static site was **rebuilt** after you changed it;
   2. the API logs for errors;
   3. that `FRONTEND_URL` exactly matches the site's origin (scheme + host, no trailing slash). Otherwise the browser blocks requests with a **CORS** error, which you can see in the browser console (F12).

## Troubleshooting

| Problem | Fix |
|---|---|
| `RuntimeError: DATABASE_URL is not set` | You have no `backend/.env`, or you started Flask from another folder. Run it from `backend/`. |
| `JWT_SECRET_KEY is missing or too short` | Put a 64-character hex string in `.env` (see step 4). |
| `password authentication failed for user "postgres"` | The password in `DATABASE_URL` is wrong. |
| `database "helpdesk" does not exist` | Do step 3. |
| `flask: command not found` / `No such command "db"` | The venv isn't active, or you're not in `backend/`. |
| Frontend shows "Cannot reach the server" | The backend isn't running, or `VITE_API_URL` is wrong. Restart `npm run dev` after editing `.env`. |
| CORS error in the browser console | `FRONTEND_URL` in `backend/.env` must match the frontend origin exactly (default `http://localhost:5173`). |
| Logged out unexpectedly | The token expired (default 12 h, set with `JWT_EXPIRES_HOURS`). |

## Security notes

- Passwords are bcrypt-hashed. Tokens are signed with `JWT_SECRET_KEY` and expire.
- Authorization is checked in Flask on every request. The React role checks only hide buttons.
- The JWT is stored in `localStorage`. That's simple and common, but any XSS bug could read it. React escapes output by default and this app never renders raw HTML. A stronger (more complex) design would use httpOnly cookies with CSRF protection.
- There is no rate limiting on login. Consider adding Flask-Limiter before a public production launch.

## Future enhancements

Email notifications · SLA due dates and overdue flags · escalation · file attachments · CSV export · server-side pagination · knowledge base.
