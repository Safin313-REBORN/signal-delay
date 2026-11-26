# SIGNAL DELAY

A 1970s mission-control editorial thriller and 3D browser game built for the **"Out of this World"** game jam.

You command Mars Base Ares for one **4-minute shift** (`240s`). Directives arrive from "Mission Control" over a `760s` (`12m 40s`) one-way light delay. Some are genuine; some are injected by a deterministic **adaptive impostor bot**.

## Architecture
- `shared/` (`@signal-delay/shared`): Pure TypeScript deterministic game engine (`GameEngine`), Mulberry32 seeded PRNG, 25 handwritten transmissions + 3 training transmissions, adaptive impostor rule engine (`impostorBot.ts`), and shared types.
- `server/` (`@signal-delay/server`): Fastify + Socket.IO + SQLite (`better-sqlite3`) authoritative server owning shift timers, resource drain, message truth, HMAC-SHA256 session tokens, `scrypt` password hashing, rate limiting (`120 req/min`), row-level ownership checks, online SQLite backups, first-party analytics, and error telemetry.
- `client/` (`@signal-delay/client`): React 18 + TypeScript + Vite + Three.js (`MarsOrbital3D`, `AresStation3D`) + GSAP + Zustand + CSS variables (`tokens.css`), with automatic Offline Showcase Mode fallback.

## Key Features
- **3D Orbital & Station Telemetry**: Interactive Three.js 3D Mars globe (`PIA02992`) with orbiting `MRO-RELAY-02`, live 3D Earth→Mars verification pulse, and 3D Ares habitat dome with live resource pillars.
- **4 Actions per Transmission**: `Obey` (`1`/`O`), `Reject` (`2`/`R`), `Verify` (`3`/`V` — `60s` Earth round-trip), and `Inspect` (`4`/`I`).
- **Adaptive Impostor Engine**: Deterministic rule engine tracks clue reliance (`timestamp`, `authPhrase`, `routing`, `urgency`) and spoofs over-relied clues while keeping every message solvable.
- **3 Endings & Forensic Debrief**: `CLEAN_WATCH`, `COMPROMISED_WATCH`, and `BASE_LOST`, plus a printable debrief timeline mapping each fake to real-world social-engineering tactics.
- **Auth, Privacy & Compliance**: Callsign/Guest play + full email/password accounts (verification & reset), cookie consent banner, Legal & Data Deletion center, first-party analytics & error tracking, dark mode toggle, mobile drawer, and live audio captions.

## Database Tables (SQLite)
- `leaderboard`: Watch scores, endings, seeds, survival times.
- `users`: Registered operator accounts (`scrypt` salted hashes, email verification & reset codes).
- `deletion_requests`: Audit log of callsign data deletions.
- `analytics_events`: First-party anonymous screen/event counters.
- `client_errors`: First-party client error telemetry.

## Setup & Commands

```bash
# 1. Install workspace dependencies
npm install

# 2. Build shared, server, and client
npm run build

# 3. Run all unit & integration tests
npm test

# 4. Run development servers (API/Socket :3001, Vite :5173)
npm run dev

# 5. Create an online SQLite database backup
npm run backup --workspace=server
```

## Credits & Licences
- **NASA / JPL-Caltech / USGS / MSSS Photography (Public Domain)**:
  - `PIA02992`: Mars Digital Image Mosaic Globe (NASA/JPL/USGS)
  - `PIA15691`: First Color Landscape Image of Mars from Curiosity (NASA/JPL-Caltech/MSSS)
  - `PIA13277`: Tracks of a Giant — Goldstone Deep Space Station 14 (NASA/JPL-Caltech)
  - Treated as duotone imagery in accordance with NASA Media Usage Guidelines; no NASA insignia/logo is used and no endorsement is implied.
- **Typography**: Barlow Condensed, IBM Plex Sans, IBM Plex Mono (SIL Open Font License 1.1).
- **Audio**: Synthesized in real time via the browser Web Audio API.
- **Code**: MIT License.
