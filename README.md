# CodeSwap Arena

**Create. Swap. Debug. Win.**

**CodeSwap Arena** is a multi-organizer, multi-contest, multiplayer code debugging competition platform.

## How It Works

1. **Enter Directly (No Student Account Needed)** — Students/Teams simply enter the **Contest Code / PIN**, write their **Name / Team Name**, and pick an **Allowed Programming Language**. Organizers sign in with their organizer account.
2. **Receive Ready-Made ~40-Line Code** — Organizers provide complete ~40-line programs across C, C++, Java, Python, and JavaScript. Teams do not write the original base program.
3. **Introduce Intentional Errors (Max 6)** — Teams insert up to **6 intentional, reasonable errors/changes** into the given program while keeping core signatures intact. Live diff validation blocks `0` or `> 6` changes.
4. **Anonymous Swap** — The platform's Derangement Engine anonymously swaps each modified submission to another team (`sender !== recipient`).
5. **Repair & Evaluate** — Teams run and debug the received code, submit fixes, and are evaluated against automated hidden test cases plus organizer verification.
6. **Qualify Across 4 Decreasing-Time Rounds** — Contests default to **4 rounds with decreasing time limits** (e.g., `15m/25m` -> `12m/20m` -> `10m/15m` -> `8m/10m`). The **fastest completely fixed team** advances; if nobody finishes 100%, advancement compares the **fewest unresolved errors** (most correct fixes).

## Key Features

- **Frictionless Student Entry & Organizer Auth**:
  - Organizers register/log in with email & password to manage contests, co-organizers, code libraries, timers, swaps, and advancement.
  - Students directly enter a Contest Code / PIN, write their name or team name, select a language, and launch straight into the arena (legacy Participant ID + Access Code login is also supported).
- **Multi-Organizer & Multi-Contest Isolation**: Strict RBAC, contest ownership guards, co-organizer granular permissions, public discovery, and private PIN-protected contests.
- **4-Round Tournament Progression**: Automated decreasing-timer round generation, editable pre-round timers, server-authoritative countdowns, pause/resume controls, and organizer-confirmed advancement filtering.
- **Max 6 Errors Enforcement**: Client + server line-level LCS diff analysis enforcing 1 to 6 intentional modifications.
- **Online Execution & Scoring**: Judge0 API integration with isolated local fallback runner for Python, JavaScript, C, C++, and Java.

## Tech Stack

- **Frontend**: React 18, Vite, Tailwind CSS, React Router DOM, Monaco Editor, Axios, Socket.IO Client, Lucide React
- **Backend**: Node.js, Express.js, Socket.IO, JWT, bcryptjs
- **Database**: PostgreSQL (Neon / remote via `pg`, with automatic embedded `@electric-sql/pglite` fallback for zero-config local runs)

## Getting Started

1. **Install dependencies**:
   ```bash
   npm run install:all
   ```

2. **Configure environment (optional for local mode)**:
   Copy `backend/.env.example` to `backend/.env` if deploying with Neon PostgreSQL or Judge0:
   ```env
   PORT=5000
   DATABASE_URL=your_neon_postgresql_url
   JWT_SECRET=your_jwt_secret
   JUDGE0_API_URL=https://judge0-ce.p.rapidapi.com
   JUDGE0_API_KEY=your_rapidapi_key
   ```
   *(If `DATABASE_URL` is omitted locally, the backend automatically uses embedded PostgreSQL via PGlite.)*

3. **Run database migration & seed**:
   ```bash
   cd backend
   node database/migrate.js
   node database/seed.js
   ```

4. **Start backend & frontend**:
   ```bash
   npm run dev
   ```

## Demo Credentials (After Seeding)

- **Student / Team Direct Entry** (`/student/login` or `/join-pin`):
  - **Public Live Contest Code**: `BUG2026` (or `WEB2026`)
  - **Private Contest PIN**: `889900`
  - Just enter the code, type your name/team name, and pick a language!
- **Organizer Accounts** (`/login`):
  - `alex@university.edu` / `Organizer@123`
  - `sarah@techclub.org` / `Organizer@123`
- **Platform Admin** (`/admin/login`):
  - `admin@codeswaparena.com` / `Admin@123456`

## Automated End-to-End Verification

With the backend server running on port 5000:
```bash
cd backend
node test/simulation.js
```

## License

MIT
