# Development setup on a new machine

How to get the help desk running locally on a fresh computer, and what does **not**
travel with a `git clone`. For the full reference (Docker-only stack, tests, everyday
commands) see [backend/docs/SETUP.md](backend/docs/SETUP.md).

The repository holds two separate projects with their own lockfiles: `backend/` (NestJS
API, worker and shared packages, a pnpm workspace) and `frontend/` (Next.js). Run each
project's commands from its own folder.

---

## 1. Before you leave the old machine

A clone gets you only what is committed and pushed. Check these first.

- [ ] **Uncommitted work.** Run `git status`. Anything listed exists only on that
      machine. Commit it to a branch and push it, for example:
      ```bash
      git switch -c <your-branch>
      git add -A && git commit -m "Work in progress"
      git push -u origin <your-branch>
      ```
      `git add -A` is safe here: `.gitignore` already excludes `.env`, `.env.*`,
      `node_modules/`, `.next/` and local storage.
- [ ] **Environment files.** These are git-ignored on purpose and hold secrets:
      - `backend/.env`
      - `frontend/.env.local`

      Move them through a password manager or an encrypted drive, never through git,
      chat or email. You can also skip moving them and create fresh ones (section 4).
      For local development, fresh ones are fine.
- [ ] **Local data (optional).** Local tickets and users live in the Docker volume of
      the `postgres` container, and uploaded files live in `backend/api/storage/`. Neither
      moves with git. Usually you just re-seed (section 5). To keep the data:
      ```bash
      docker exec digisoft-helpdesk-backend-postgres-1 pg_dump -U digisoft -Fc digisoft_helpdesk > helpdesk.dump
      ```
- [ ] **Cloud credentials.** Do not copy `~/.aws/credentials` or other access keys
      by hand. On the new machine, sign in with credentials issued for that machine.

> **If the project folder syncs through OneDrive** you may get the uncommitted files and
> `.env` files automatically on the new machine. Even then, delete `node_modules/` and
> `.next/` in both projects and reinstall: pnpm's links and Next's build cache do not
> survive file syncing (see "Known problems on Windows").

---

## 2. Install the tools

| Tool | Version | Notes |
|---|---|---|
| Git | any recent | On Windows, use **Git Bash** for the commands in this file |
| Node.js | 22 (20 minimum) | |
| pnpm | 10.33.0 | `npm install -g pnpm@10.33.0` (this is the version both `package.json` files pin) |
| Docker Desktop | any recent | Runs Postgres, Redis and the mail catcher |
| AWS CLI v2 | optional | Only for deployment work |

Check them:

```bash
node -v && pnpm -v && docker --version && git --version
```

---

## 3. Get the code

Clone **outside** OneDrive, Dropbox or any other synced folder, for example
`C:\dev\Digisoft-Desk`.

```bash
git clone https://github.com/WorkEasy360/helpdesk-workeasy.git Digisoft-Desk
cd Digisoft-Desk
git remote rename origin workeasy           # the organization's repository
git remote add origin https://github.com/adarshsingh1262/Digisoft-Desk.git   # personal fork, optional
git fetch --all
git switch <your-branch>                     # the branch you pushed in step 1
git config user.name  "Your Name"
git config user.email "you@example.com"
```

The remote names above match the old machine: `workeasy` is the organization repository
that production deploys from, and `origin` is the personal fork.

---

## 4. Environment files

### Backend: `backend/.env`

```bash
cd backend
cp .env.example .env
```

Then edit `backend/.env`:

| Key | What to set |
|---|---|
| `JWT_SECRET`, `JWT_REFRESH_SECRET` | Two different random values. Generate each with `openssl rand -base64 48` |
| `DATABASE_URL` | Keep the example value (`postgresql://digisoft:digisoft@localhost:5432/digisoft_helpdesk?schema=public`), **except** if PostgreSQL is also installed natively on the machine: then use port `5433` and see "Port 5432 already in use" below |
| `CHANNEL_ENCRYPTION_KEY` | `openssl rand -base64 32`. Without it you cannot connect channels (email, WhatsApp, etc.) in Settings → Channels |
| `AI_PROVIDER` | `HEURISTIC` (the default) needs no key. To use a real model, set `AI_PROVIDER`, `AI_MODEL` and `AI_API_KEY`. A real provider without `AI_API_KEY` stops the API from booting |

Everything else can stay as in the example for local work. Email goes to the local mail
catcher (`SMTP_HOST=localhost`, `SMTP_PORT=1025`) and uploads are stored on disk
(`STORAGE_PROVIDER=local`).

### Frontend: `frontend/.env.local`

```bash
cd ../frontend
cp .env.example .env.local
```

The defaults point at the local API (`http://localhost:4000`) and need no changes.

---

## 5. First run

### 5.1 Start the databases (Docker)

Start Docker Desktop first, then:

```bash
cd backend
docker compose --profile local-db up -d postgres redis mailhog
docker compose ps        # postgres and redis should become "healthy"
```

Only these three run in Docker. The API, worker and frontend run on the host (next
steps), so code changes reload instantly.

### 5.2 Install, build, migrate, seed (backend)

The API and the database scripts read settings from the **environment**, not from
`backend/.env` directly: they run from subfolders (`backend/api`, `backend/packages/db`)
where no `.env` exists. So load `backend/.env` into the shell first. Do this in every
new terminal that runs backend commands:

```bash
cd backend
set -a && . ./.env && set +a     # Git Bash: export everything in .env
```

Then, once:

```bash
pnpm install
pnpm build            # builds every workspace package; also generates the Prisma client
pnpm db:deploy        # create the schema from the committed migrations
pnpm db:seed          # demo organization and users
```

### 5.3 Run everything

Use three terminals.

```bash
# Terminal 1: API on http://localhost:4000
cd backend && set -a && . ./.env && set +a && pnpm dev:api

# Terminal 2: background worker (email, SLA, automation, AI, reports)
cd backend && set -a && . ./.env && set +a && pnpm dev:worker

# Terminal 3: web app on http://localhost:3000
cd frontend && pnpm install && pnpm dev
```

### 5.4 Sign in

Open http://localhost:3000 and sign in with a seeded account:

| Email | Password | Role |
|---|---|---|
| `admin@digisoft360.local` | `ChangeMe123!` | Super Admin |
| `agent@digisoft360.local` | `ChangeMe123!` | Agent |

These are local demo accounts only. Never use them anywhere reachable from a network.

| Service | Address |
|---|---|
| Web app | http://localhost:3000 |
| API health | http://localhost:4000/api/v1/health |
| Mail catcher (all outgoing email lands here) | http://localhost:8025 |

The first page load after starting the web app can take up to a minute while Next.js
compiles. After that it is fast.

---

## 6. Checks before you commit

```bash
cd backend  && pnpm typecheck && pnpm lint && pnpm test
cd frontend && pnpm typecheck && pnpm lint
```

---

## 7. Stopping

Stop the three terminals with `Ctrl+C`. On Windows, `pnpm dev` sometimes leaves child
Node processes running, which keeps ports 3000 and 4000 busy. If the next start
complains about a port in use:

```powershell
# PowerShell: stop Node processes that belong to this project only
Get-CimInstance Win32_Process -Filter "Name='node.exe'" |
  Where-Object { $_.CommandLine -match 'Digisoft-Desk|dev:api|dev:worker|@digisoft/' } |
  ForEach-Object { Stop-Process -Id $_.ProcessId -Force }
```

Stop the databases (data is kept in Docker volumes):

```bash
cd backend && docker compose stop
```

---

## 8. Known problems on Windows

**Port 5432 already in use.** If PostgreSQL is installed natively, Docker's Postgres
cannot take 5432, or worse, both bind it and connections reach whichever answers first.
Publish the container on 5433 instead. Create `backend/docker-compose.override.yml`
(machine-specific, do not commit it):

```yaml
# Native PostgreSQL owns 5432 on this machine, so the container uses 5433.
# `!override` replaces the port list; without it Compose would publish 5432 as well.
services:
  postgres:
    ports: !override ['5433:5432']
```

and set `DATABASE_URL` in `backend/.env` to `...@localhost:5433/digisoft_helpdesk?schema=public`.
Compose picks the override file up automatically.

**`EINVAL: invalid argument, readlink '...\.next\...'` when starting the web app.** The
Next.js build cache is damaged, usually because the folder lives in OneDrive. Delete it
and start again: `rm -rf frontend/.next`. Keeping the project outside synced folders
avoids this.

**`EPERM` on `symlink` during `pnpm build` in `frontend/`.** The production build's
standalone output creates symlinks, which Windows only allows with Developer Mode on
(Settings → System → For developers). It does not affect `pnpm dev`, and CI builds on
Linux.

**The API stops at startup with a configuration error.** The shell does not have
`backend/.env` loaded. Run `set -a && . ./.env && set +a` from `backend/` in that
terminal (section 5.2).

**Browser tests (Playwright).** Run `pnpm exec playwright install chromium` once in
`frontend/`, or use the installed Edge by launching with `channel: 'msedge'`.

---

## 9. Deployment

Production (`help.workeasy360.com`) runs on the WorkEasy360 platform, not from this
machine. It is being moved to a pipeline: CI on `main` → images in Amazon ECR → the
platform's deploy command on the host. You do not need deployment access to develop.
If you do deployment work, install the AWS CLI and sign in with credentials issued to
you for that machine. The pipeline drafts, what is already applied and the remaining
steps are in [deploy/platform/README.md](deploy/platform/README.md).
`deploy/README.md` describes the older single-server setup.
