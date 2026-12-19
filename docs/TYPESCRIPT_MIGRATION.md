# TaskFlow Pro — Gradual TypeScript Migration Strategy

This repository is intentionally prepared for **incremental** JavaScript-to-TypeScript migration without forcing a risky big-bang rewrite.

## Current Setup

- Both `backend/tsconfig.json` and `frontend/tsconfig.json` are configured with:
  - `"allowJs": true`
  - `"checkJs": false`
  - `"noEmit": true`
  - `"strict": true` (applies strictly to every newly added `.ts`/`.tsx` file)
- `npm --prefix backend run typecheck` and `npm --prefix frontend run typecheck` run `tsc --noEmit` in CI.
- Existing `.js`/`.jsx` files continue to build and run unchanged.

## Recommended Phased Migration Order

1. **Phase 1 — Domain contracts & pure utilities**
   - Migrate `backend/src/utils/taskFields.js` → `.ts` (task status, priority, sort allowlists).
   - Add frontend type definitions (`frontend/src/types/task.ts`, `auth.ts`) matching `docs/openapi.yaml`.
2. **Phase 2 — Frontend API & state layer**
   - Migrate `frontend/src/services/api.js` → `.ts`.
   - Migrate `frontend/src/hooks/redux.js` → `.ts` with typed `RootState` and `AppDispatch`.
   - Migrate `frontend/src/store/index.js`, `authSlice.js`, `taskSlice.js` → `.ts`.
3. **Phase 3 — Frontend UI components & pages**
   - Migrate leaf components first (`LoadingSpinner`, `TaskCard`, `Layout`).
   - Migrate pages (`Login`, `Register`, `Profile`, `Dashboard`, `TaskForm`, `Tasks`, `App`).
4. **Phase 4 — Backend infrastructure & API**
   - Add `@types/express`, `@types/cors`, `@types/cookie-parser`, `@types/jsonwebtoken`, `@types/bcryptjs`, `@types/node` when migrating backend files.
   - Migrate `config/` → `middleware/` → `models/` → `controllers/` → `routes/` → `app.ts` / `server.ts`.
   - Decide whether to build with `tsc` (`outDir: dist`) or run via `tsx` in production.
5. **Phase 5 — Enforce full type safety**
   - Set `"allowJs": false` (or enable `"checkJs": true` for any remaining JS scripts).
   - Add ESLint `@typescript-eslint` parser/rules once `.ts`/`.tsx` files are introduced.

## Rules During Migration

- Migrate one small vertical slice per PR; keep tests green after every commit.
- Never rename API fields or weaken auth/validation rules during a pure typing PR.
- Keep `docs/openapi.yaml` aligned with TypeScript DTOs.
