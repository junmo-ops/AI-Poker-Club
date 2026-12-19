# CLAUDE.md — agent guide for Pip

**Pip** is a clean, single-player Texas Hold'em web app (play money, no account needed,
mobile-first). GitHub repo: [`playpip/pip-web`](https://github.com/playpip/pip-web).

Full documentation lives in **[`docs/`](./docs/README.md)** — read it before non-trivial
work. This file is the quick-start and the non-negotiables.

## Read first (by task)

| Doing… | Read |
|--------|------|
| Anything | [docs/README.md](./docs/README.md), [docs/upstream/architecture.md](./docs/upstream/architecture.md) |
| Poker rules / AI | [docs/upstream/poker-engine.md](./docs/upstream/poker-engine.md) |
| Tournament pacing / economy | [docs/upstream/game-flow.md](./docs/upstream/game-flow.md) |
| UI / styling | [docs/upstream/design.md](./docs/upstream/design.md) |
| Copy / naming / tone | [docs/upstream/brand.md](./docs/upstream/brand.md) |
| Venues / venue art | [docs/upstream/venues.md](./docs/upstream/venues.md) |
| Blackjack | `src/lib/blackjack/` — its own engine, deliberately outside `src/lib/poker/` |
| Coaching / review / the report | [docs/upstream/review.md](./docs/upstream/review.md) |
| Anything paid / gated | [docs/upstream/membership.md](./docs/upstream/membership.md) |
| The Pip Rating / leaderboard | [docs/upstream/rating.md](./docs/upstream/rating.md) |
| Friends / profiles / inbox | [docs/upstream/social.md](./docs/upstream/social.md) |
| Game history (games on the account) | [docs/upstream/games.md](./docs/upstream/games.md) |
| The admin panel (Team Pip only) | [docs/upstream/admin.md](./docs/upstream/admin.md) |
| Persistence / backup / offline PWA | [docs/upstream/data-and-offline.md](./docs/upstream/data-and-offline.md) |
| Setup / testing / conventions / deploy | [docs/upstream/development.md](./docs/upstream/development.md) |

## The three layers (respect the boundaries)

1. **Engine** — `src/lib/poker/`. Pure, deterministic, React-free, unit-tested. Rules live here.
2. **Orchestration** — `src/store/game.ts` (turn pacing, AI timers, economy) + `src/store/profile.ts` (persisted).
3. **Presentation** — `src/components/`, `src/app/`. Reads stores; look & feel only.

Rules change → engine (+ tests). Pacing/money → game store. Looks → components + tokens.

## Non-negotiables

- **Package manager: pnpm.** Never hand-pin versions — install latest, let pnpm resolve.
- **Tests: AVA**, not Vitest. Engine changes ship with tests.
- **Colours: theme tokens only.** Never hardcode `bg-white/…`, `text-black`, etc. Use
  `foreground/<alpha>` for subtle surfaces, `bg-primary`/`text-primary-foreground` for
  emphasis. **Dark only** — there is no light mode (removed 2026-10-03). (See docs/upstream/design.md.)
- **No real money framing.** Play-money "chips" only; never show `$`. No casino textures,
  no pop-ups, no dark patterns. (See docs/upstream/brand.md.)
- **Determinism in the engine.** Pass a seeded `Rng`; no `Date.now()`/`Math.random()` in
  logic that must be reproducible.
- **Engine stays pure.** No React/store/browser imports in `src/lib/poker/`.
- **Persisted profile changes** → bump `PERSIST_VERSION` + add a `migrate` branch in
  `src/store/profile.ts`.
- **`set-state-in-effect`** (React 19 rule, enforced by convention) — use the patterns in
  docs/upstream/development.md (`useHydrated`, mount-form-while-open), not `setState` in `useEffect`.
- **The Pip Rating is public; the Roll is not.** Nobody sees anybody else's Roll or Roll
  title, unless that player chose to show it on their public profile (Will, 2026-11-22,
  docs/upstream/social.md). Never at a table. The Pip Rating (decision quality, docs/upstream/rating.md) is public with a leaderboard, by
  Will's decision of 2026-11-04, behind `NEXT_PUBLIC_RATING` until the backend is live.
- **Releases are automatic.** Pushing to `main` deploys *and* cuts a release: the version
  auto-bumps (patch by default; `#minor`/`#major` in the commit **subject line** to bump
  harder — the body is ignored), tags, and publishes a GitHub Release. Don't bump
  `package.json` version by hand. (See docs/upstream/development.md → Deploy & releases.)

## Commands / definition of done

```bash
pnpm dev         # http://localhost:3000
pnpm test:all    # full gate: format, types, lint (biome), AVA, knip, audit
pnpm test        # AVA engine suite only
pnpm format      # biome — format + safe fixes
pnpm build       # for structural changes
```

A change is done when **`pnpm test:all` passes** (and `build` for structural work).
UI isn't unit-tested — verify UI by running the app. Commit/push only when asked.
