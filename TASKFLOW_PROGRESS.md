# TaskFlow Pro — Project Progress & Audit Report

> **Last Audited:** 2026-12-19
>
> **Git Branch:** `main` (HEAD: `7d8a89ca`, ahead of `origin/main` by 6 commits)
>
> **Status:** P0.1–P0.7 + security patches committed; P1 (Workspaces, RBAC, Invitations, Projects) complete & verified

---

## 1. Project Overview & Objective

**TaskFlow Pro** (currently branded as *MERN Task Management System* / *TaskManager* in `README.md`, `index.html`, and UI components) is a full-stack MERN task management application providing authenticated personal task tracking with CRUD operations, search, filtering, sorting, pagination, overdue detection, and a dashboard analytics view.

The ongoing P0 hardening effort transforms the initial project (`b85f0803`) into a tested, secure, validated, and reliable baseline before adding new TaskFlow Pro features.

**Planned Direction (from codebase & roadmap):**
- Solidify testing, authorization, validation, cookie-based session security, and core task/dashboard correctness (P0).
- Resolve remaining UI/UX bugs, edge cases, and technical debt (e.g., repository hygiene, linting, distinct urgent priority styling, password reset/session management placeholders).
- Expand into full TaskFlow Pro product capabilities (e.g., rebranding, security headers/rate limiting, richer filtering such as overdue/pending views, profile/password/session features, CI checks).

---

## 2. Current Technology Stack

### Backend (`backend/`, ESM `"type": "module"`)
| Category | Package / Tool | Version |
|----------|---------------|---------|
| Runtime / Framework | Express | `^4.18.2` |
| Database / ODM | MongoDB + Mongoose | `^8.0.3` |
| Auth & Crypto | `jsonwebtoken`, `bcryptjs`, `cookie-parser` | `^9.0.2`, `^2.4.3`, `^1.4.6` |
| Validation | `express-validator` | `^7.0.1` |
| CORS / Config | `cors`, `dotenv` | `^2.8.5`, `^16.3.1` |
| Testing | `vitest`, `supertest`, `mongodb-memory-server` (MongoDB `7.0.14`) | `^1.6.1`, `^7.3.2`, `^10.4.3` |
| Dev Server | `nodemon` | `^3.0.2` |

### Frontend (`frontend/`, ESM `"type": "module"`)
| Category | Package / Tool | Version |
|----------|---------------|---------|
| UI / Build | React, React DOM, Vite | `^18.2.0`, `^18.2.0`, `^5.0.8` |
| Routing | React Router DOM | `^6.21.0` |
| State | Redux Toolkit, React Redux | `^2.0.1`, `^9.0.4` |
| Styling | Tailwind CSS, PostCSS, Autoprefixer | `^3.3.6`, `^8.4.32`, `^10.4.16` |
| HTTP / Dates / UI | Axios, `date-fns`, `@headlessui/react`, `@heroicons/react`, `react-hot-toast` | `^1.6.2`, `^2.30.0`, `^1.7.17`, `^2.0.18`, `^2.4.1` |
| Testing | `vitest`, `@testing-library/react`, `@testing-library/user-event`, `@testing-library/jest-dom`, `jsdom` | `^1.6.1`, `^14.3.1`, `^14.6.15`, `^6.9.1`, `^24.1.3` |

---

## 3. Current Architecture

```
Task Manager/
├── .gitignore                        # Ignores .env/.env.* (except .env.example), node_modules/, dist/, *.log
├── README.md                         # Setup, API contract, auth/CSRF & deployment docs
├── TASKFLOW_PROGRESS.md              # This progress & audit report
├── backend/
│   ├── src/
│   │   ├── app.js                    # Express app factory (createApp) for runtime & tests
│   │   ├── server.js                 # Loads env, connects MongoDB, starts HTTP server
│   │   ├── config/
│   │   │   ├── db.js                 # Mongoose connection
│   │   │   ├── env.js                # Startup environment validation & TRUST_PROXY parser
│   │   │   └── security.js           # Origin allowlist & cookie policy helpers
│   │   ├── controllers/
│   │   │   ├── authController.js     # register, login, logout, getMe
│   │   │   └── taskController.js     # CRUD, search/filter/sort/paginate, dashboard aggregation
│   │   ├── middleware/
│   │   │   ├── auth.js               # Cookie-only JWT protect()
│   │   │   ├── authValidation.js     # express-validator rules for register/login (max 128-char pwd)
│   │   │   ├── errorHandler.js       # Central sanitized error handler (400/404/409/413/500)
│   │   │   ├── rateLimit.js          # In-memory fixed-window rate limiter (login/register/api)
│   │   │   ├── requestOrigin.js      # Strict Origin allowlist CSRF protection
│   │   │   ├── securityHeaders.js    # API HTTP security headers (HSTS in prod, CSP, CORP)
│   │   │   └── taskValidation.js     # Query-key safety + express-validator rules for tasks
│   │   ├── models/
│   │   │   ├── Task.js               # Task schema with timestamps, urgent priority & indexes
│   │   │   └── User.js               # User schema with bcrypt pre-save & JWT helper
│   │   ├── routes/
│   │   │   ├── authRoutes.js         # /api/auth factory with rate limiters
│   │   │   └── taskRoutes.js         # /api/tasks (all protected via router.use(protect))
│   │   └── utils/
│   │       └── taskFields.js         # Constants, allowlists, pickEditableTaskFields()
│   ├── tests/
│   │   ├── setup.js                  # Isolated mongodb-memory-server test lifecycle
│   │   └── api.test.js               # 79 backend API integration tests
│   ├── .env.example                  # Documented env vars (no secrets)
│   └── vitest.config.js
└── frontend/
    ├── src/
    │   ├── App.jsx                   # Routes, PrivateRoute/PublicRoute, SessionUnavailable, auth listener
    │   ├── main.jsx                  # Redux Provider, BrowserRouter, Toaster
    │   ├── index.css                 # Tailwind layers, component classes, .task-card-actions, .badge-urgent
    │   ├── components/
    │   │   ├── Layout.jsx            # Sticky header, desktop/mobile nav, user dropdown
    │   │   ├── LoadingSpinner.jsx
    │   │   └── TaskCard.jsx          # Card display, edit link, delete confirm, badges
    │   ├── hooks/
    │   │   └── redux.js              # useAppDispatch / useAppSelector wrappers
    │   ├── pages/
    │   │   ├── Dashboard.jsx         # Stats cards, progress ring, priority bars, recent tasks
    │   │   ├── Login.jsx
    │   │   ├── Profile.jsx           # Read-only profile, placeholder security tab, logout
    │   │   ├── Register.jsx
    │   │   ├── TaskForm.jsx          # Create/edit task form with loading/error/stale guards
    │   │   └── Tasks.jsx             # URL-driven search, filters, sorting, pagination
    │   ├── services/
    │   │   └── api.js                # Axios client (withCredentials, VITE_API_URL || /api, 401 event)
    │   ├── store/
    │   │   ├── index.js              # Redux store (auth, tasks)
    │   │   ├── authSlice.js          # Cookie-based auth & sessionStatus state machine
    │   │   └── taskSlice.js          # Task CRUD, list/currentTask/dashboard/mutation state
    │   ├── test/
    │   │   ├── setup.js              # jest-dom, cleanup, localStorage clear, resetAllMocks
    │   │   └── testUtils.jsx         # createTestStore, renderWithProviders
    │   └── __tests__/
    │       └── auth-and-tasks.test.jsx # 31 frontend component/integration tests
    ├── vercel.json                   # /api proxy rewrite & SPA fallback
    ├── vite.config.js                # Dev proxy /api -> http://localhost:5000
    └── vitest.config.js
```

**Data Flow & Auth Model:**
- Frontend uses Axios with `withCredentials: true` against `VITE_API_URL || '/api'`.
- Backend stores JWT only in an `HttpOnly` cookie (`Path=/`, `Secure` in production, `SameSite=Lax` in dev / `None` in prod by default, overridable via `AUTH_COOKIE_SAME_SITE`). No tokens in JSON responses, `localStorage`, or `Authorization` headers.
- State-changing requests (`POST`, `PUT`, `PATCH`, `DELETE`) require an `Origin` header matching `CLIENT_URLS` / `CLIENT_URL` (CSRF defense alongside credentialed CORS allowlist).
- Task endpoints enforce ownership directly in MongoDB queries (`{ _id, user: req.user.id }`) and return `404` for both missing and non-owned tasks.
- Task list API returns `{ success, count, total, pagination: { page, limit, total, totalPages }, data }`.

---

## 4. Milestone Review (Verified Against Code & Tests)

> **Important:** All P0.1–P0.4 changes are currently **uncommitted** on top of commit `b85f0803`.

| Milestone | Status | Verification Summary |
|-----------|--------|----------------------|
| **P0.1 — Testing infrastructure & baseline tests** | **Committed (`247b2449`)** | `app.js` factory extracted; Vitest, Supertest, `mongodb-memory-server` (7.0.14), React Testing Library, and jsdom configured. Backend: 65/65 passing. Frontend: 29/29 passing. |
| **P0.2 — Task ownership, authorization & input validation** | **Committed (`247b2449`)** | Ownership-scoped queries (`404` on other users' tasks), `400` on invalid Mongo IDs, `pickEditableTaskFields` allowlist preventing `user` mutation, `express-validator` on all task routes, literal regex escaping, search max 100 chars, safe-integer pagination (`limit <= 100`), sort allowlist, strict ISO-8601 `dueDate` (including `null` clearing), plus `pending` and `overdue` query filters added in P0.5. |
| **P0.3 — Authentication & cookie-based session security** | **Committed (`247b2449`)** | Cookie-only auth (Bearer & `localStorage` removed), `SameSite`/`Secure`/`Path=/`/capped-expiry cookie options, `POST /api/auth/logout`, strict `Origin` CSRF middleware, credentialed CORS allowlist, `authValidation.js`, duplicate email `409`, deleted-user `401` + clearCookie, DB error returns `500`, `toSafeUser`, frontend `sessionStatus` machine with StrictMode deduplication and `taskflow:auth-expired` event, `.env.example`, updated `.gitignore` & `README.md`. |
| **P0.4 — Task and dashboard fixes** | **Committed (`247b2449`)** | All 7 core P0.4 requirements implemented and verified with regression tests. |
| **P0.5 — UI/UX improvements & repository cleanup** | **Committed (`81e66440`, `c500eac0`, `4af531a1`)** | Fixed desktop filter visibility, search input `pr-10`, `Layout.jsx` `NavLink` props, Dashboard `Pending`/`Overdue` links & `Urgent` stat card, backend `status=pending` & `overdue=true/false` filters, TaskFlow Pro favicon/branding, `.gitattributes`, expanded `.gitignore`, untracked 19,150 generated files, and fixed session 404 detail display + `frontend/.env.example`. |
| **P0.6 — Security & reliability hardening** | **Committed (`5631dbf6`)** | Zero-dependency HTTP security headers (`securityHeaders.js`), in-memory rate limiting (`rateLimit.js`), startup env validation (`env.js`), `100kb` body cap, JSON 404 fallback, sanitized production `500` errors, unsafe Mongo query-key rejection, 128-char password cap, `Task` compound indexes, and dead `authorize()` removed. |
| **P0.7 — DX, TypeScript prep & CI/CD** | **Committed (`9ec7e129`)** | ESLint 9 flat config for backend & frontend, `.editorconfig`, `.prettierrc.json`, `.prettierignore`, gradual `tsconfig.json`, `docs/TYPESCRIPT_MIGRATION.md`, `docs/openapi.yaml`, `.github/workflows/ci.yml`, `.github/workflows/security-audit.yml`, updated `README.md`. Non-breaking prod security patches committed in `7d8a89ca`. |
| **P1 — Workspace & Project Management** | **Committed (`dfdedc30`)** | Models (`Workspace`, `WorkspaceMembership`, `WorkspaceInvitation`, `Project`), User `defaultWorkspace`, Task optional `workspace`/`project` + idempotent backfill service & `migrateP1.js` CLI script, RBAC middleware (`admin`/`manager`/`member`), tenant isolation (`404` non-member), full workspace/member/invitation/project APIs, OpenAPI spec updated, Redux slices (`workspaceSlice`, `projectSlice`), TS domain types (`domain.ts`), pages (`Workspaces`, `Team`, `Invitations`, `Projects`, `ProjectDetails`), Layout workspace selector & nav badge, TaskForm project dropdown. |
| **P2 — Advanced Task Management** | **Complete (committing checkpoint)** | Extended `Task` with `assignee`, `labels`, `parentTask`, `dependencies`, `reminderAt`, `attachments` + compound indexes; added `TaskComment`, `TaskActivity`, `cloudinaryService.js` (SHA-1 signed upload + HTTPS URL guard), `activityService.js`, `taskCollaborationController.js`, List/Kanban (`@dnd-kit` drag-and-drop)/Calendar views, `TaskDetails` page (`/tasks/:id`), `TaskForm` assignee/labels/reminder fields, `TaskCard` label chips & detail links. Backend: 84/84 passing; Frontend: 38/38 passing; Build: passing. |

---

## 5. P0.4 Implementation Status (Complete — 100% of P0.4 Scope)

| # | Requirement | Status | Score | Details |
|---|-------------|--------|-------|---------|
| 1 | Distinguish API task-list failures from empty state | **Complete & tested** | 100% | `taskSlice.js` tracks `listStatus` (`idle`/`loading`/`succeeded`/`failed`) and `error`; `Tasks.jsx` renders `role="alert"` error UI with Retry button. Tested for both server and network errors. |
| 2 | Decouple search & filters from every keystroke | **Complete & tested** | 100% | `localSearch` state submits to URL on form submit; `requestParams` derives from URL query string; browser back/forward sync is tested. (Pre-existing `sm:hidden` desktop filter visibility and missing `pr-10` clear-button padding are tracked for P0.5.) |
| 3 | Task editing loading/error handling & stale-request protection | **Complete & tested** | 100% | `taskSlice.js` tracks `currentTaskId`, `currentTaskRequestId`, `currentTaskLoading`, `currentTaskError`, `mutationLoading`, `mutationError`. `clearCurrentTask` now resets `mutationError`; `TaskForm.jsx` resets form/errors on create/edit switch and unmount, removes `min={today}` while editing overdue tasks, and sends `null` when clearing an existing `dueDate`. Verified by tests for 404/stale task, overdue edit, dueDate clearing, `mutationError` lifecycle, and out-of-order `fetchTask` responses. |
| 4 | Fix task updates bypassing manual `updatedAt` hook | **Complete & tested** | 100% | `Task.js` uses `{ timestamps: true }` (manual `pre('save')` hook removed); `updateTask` uses `findOneAndUpdate(..., { new: true, runValidators: true })`. Backend test asserts `updatedAt > createdAt` in both response and persisted MongoDB document. |
| 5 | Explicit dashboard priority distribution (no inference) | **Complete & tested** | 100% | `getDashboardStats` uses a single MongoDB aggregation returning `totalTasks`, `todoTasks`, `inProgressTasks`, `completedTasks`, `pendingTasks`, `lowPriorityTasks`, `mediumPriorityTasks`, `highPriorityTasks`, `urgentPriorityTasks`, `overdueTasks`. `Dashboard.jsx` renders server values directly. Verified in backend and frontend tests. |
| 6 | Fix invalid CSS values in dashboard chart colors | **Complete & tested** | 100% | `priorityData` colors use valid hex codes (`#7f1d1d`, `#dc2626`, `#d97706`, `#16a34a`) and are now directly asserted in frontend Dashboard test. |
| 7 | Explicit `urgent` task priority support & distinct badge | **Complete & tested** | 100% | Wired across `Task.js`, `taskValidation.js`, `taskController.js`, `Tasks.jsx`, `TaskForm.jsx`, `TaskCard.jsx`, `Dashboard.jsx`, and `index.css`. `.badge-urgent` uses solid `bg-danger-900 text-white` distinct from `.badge-high` (`badge-danger`). Stale test in `backend/tests/api.test.js:550` fixed; added tests for urgent create, urgent update, urgent filter, invalid priority rejection, and distinct badge classes. |

**Additional P0.4 polish included in working tree:**
- `TaskCard.jsx` & `index.css`: descriptive `aria-label`s (`Edit <title>`, `Delete <title>`) and focus/touch-accessible `.task-card-actions`.
- `Tasks.jsx`: pagination summary uses backend `total`; removed invalid `<option>` JSX icons; disabled pagination buttons during loading; clamps out-of-range page numbers.
- `Dashboard.jsx`: full-page error state with retry and inline error banner when cached stats exist; added `Pending` stat card (note link bug in Section 8).
- `taskSlice.js`: response payload validation on `fetchTasks`, `fetchTask`, `fetchDashboardStats`; null-safe `getRequestError`.

---

## 6. Verification & Test Results

All checks were run read-only without modifying application code.

| Check | Result | Details |
|-------|--------|---------|
| Backend lint (`npm --prefix backend run lint`) | **PASS** | `eslint .` — 0 errors, 0 warnings. |
| Backend syntax (`npm --prefix backend run syntax-check`) | **PASS** | All `src/` and `tests/` `.js` files passed `node --check`. |
| Backend typecheck (`npm --prefix backend run typecheck`) | **PASS** | `tsc --noEmit` — 0 errors (`allowJs: true, checkJs: false`). |
| Backend tests (`npm --prefix backend test`) | **PASS** | `Test Files: 3 passed (3)`, `Tests: 84 passed (84)` in `60.86s` (`api.test.js` 79 + `p1.test.js` 3 + `p2.test.js` 2). |
| Frontend lint (`npm --prefix frontend run lint`) | **PASS** | `eslint .` — 0 errors, 0 warnings. |
| Frontend typecheck (`npm --prefix frontend run typecheck`) | **PASS** | `tsc --noEmit` — 0 errors (`allowJs: true, checkJs: false`, strict check on `domain.ts`). |
| Frontend tests (`npm --prefix frontend test`) | **PASS** | `Test Files: 3 passed (3)`, `Tests: 38 passed (38)` in `34.19s` (`auth-and-tasks` 31 + `p1` 5 + `p2` 2). |
| Frontend production build (`npm --prefix frontend run build`) | **PASS** | `783 modules transformed`, built in `20.36s` (`dist/index.html` 0.46 kB, `dist/assets/index-CU7RhaRA.css` 62.61 kB, `dist/assets/index-Bv9bZ_Z3.js` 451.71 kB). |
| YAML validation (`ci.yml`, `security-audit.yml`, `openapi.yaml`) | **PASS** | Parsed cleanly via `js-yaml`. |
| `npm audit --omit=dev --audit-level=high` | **PARTIALLY RESOLVED** | **Fixed (non-breaking):** backend `express` (`4.22.2` → `4.22.3`), `qs` (`6.15.3` → `6.16.3`), `body-parser` (`1.20.6` → `1.20.9`), `proxy-addr` (`2.0.7` → `2.0.8`), `semver` (`7.8.5` → `7.8.6`), `mongoose` (`8.24.4` → `8.24.15`); frontend `follow-redirects` (`1.16.0` → `1.16.3`). **Remaining (breaking major upgrades, deferred):** backend `mongodb` `6.20.0` (requires `mongoose@9.13.6`, major), frontend `react-router` / `react-router-dom` `6.30.6` (requires `react-router-dom@7.18.8`, major). |
| `git diff --check` | **PASS** | Exit code `0`. |
| Live MongoDB / Render / Vercel runtime | **NOT TESTED** | Backend tests use in-memory MongoDB only. |

---

## 7. Files Changed / Added (Uncommitted Working Tree)

### Modified Tracked Files (28)
- **Root:** `.gitignore`, `README.md`
- **Backend source:** `backend/package.json`, `backend/src/controllers/authController.js`, `backend/src/controllers/taskController.js`, `backend/src/middleware/auth.js`, `backend/src/models/Task.js`, `backend/src/models/User.js`, `backend/src/routes/authRoutes.js`, `backend/src/routes/taskRoutes.js`, `backend/src/server.js`
- **Frontend source:** `frontend/package.json`, `frontend/src/App.jsx`, `frontend/src/components/TaskCard.jsx`, `frontend/src/index.css`, `frontend/src/pages/Dashboard.jsx`, `frontend/src/pages/TaskForm.jsx`, `frontend/src/pages/Tasks.jsx`, `frontend/src/services/api.js`, `frontend/src/store/authSlice.js`, `frontend/src/store/taskSlice.js`
- **Tracked generated artifacts (dirty from prior installs/build):** `backend/package-lock.json`, `backend/node_modules/.package-lock.json`, `frontend/package-lock.json`, `frontend/node_modules/.package-lock.json`, `frontend/dist/index.html`, deleted `frontend/dist/assets/index-D5-KHaPr.js`, deleted `frontend/dist/assets/index-DYPk2ssF.css`

### Untracked Files / Directories (12)
- `backend/.env.example`
- `backend/src/app.js`
- `backend/src/config/security.js`
- `backend/src/middleware/authValidation.js`
- `backend/src/middleware/requestOrigin.js`
- `backend/src/middleware/taskValidation.js`
- `backend/src/utils/taskFields.js`
- `backend/tests/api.test.js`
- `backend/tests/setup.js`
- `backend/vitest.config.js`
- `frontend/src/__tests__/auth-and-tasks.test.jsx`
- `frontend/src/test/` (`setup.js`, `testUtils.jsx`)
- `frontend/vitest.config.js`

---

## 8. Known Bugs, Technical Risks & Debt

### Functional / UI Bugs (Deferred to P0.6+)
1. **Redux list consistency (`taskSlice.js`):** `createTask.fulfilled` unshifts regardless of active filters/sort/limit; `deleteTask.fulfilled` shrinks the current page by 1 without refetching; mutations do not refresh/invalidate `dashboardStats`; `mutationLoading` is global rather than scoped per action/task.
2. **Tasks sort-default mismatch & initial flash (`Tasks.jsx:103,326`):** `Tasks.jsx` defaults `createdAt`/`dueDate` to `desc` while backend defaults all `sortBy` requests without `sortOrder` to `asc`; brief `"Loading tasks"` empty-state flash when `listStatus === 'idle'`.
3. **Profile placeholders:** `Change Password` and `View Sessions` buttons in `Profile.jsx` are disabled placeholders.

### Remaining Security Limitations (Future Milestones)
1. **Single-instance rate limiting:** `rateLimit.js` uses an in-memory `Map`; horizontal scaling across multiple backend instances requires a shared store (e.g., Redis).
2. **No token revocation list / refresh tokens:** Stateless JWT cookies remain valid until expiration or user deletion; logout clears the browser cookie only.
3. **No MFA, email verification, or password-reset flow yet** (Profile security buttons remain disabled placeholders).
4. **No automated dependency audit / SAST / CI workflow yet** (planned for P0.7).
5. **No ESLint / Prettier / `.gitattributes`:** LF→CRLF warnings across 23 files; no automated lint/format check.
6. **Duplicated constants:** Status and priority enum arrays are repeated across backend model/validator and frontend pages.
7. **Unused code / empty dir:** `statusIconMap` in `TaskCard.jsx`, unused `--status-color`/`--priority-color` inline CSS vars, empty `frontend/src/utils/` directory.
8. **Branding & placeholder UI:** UI/docs still say *TaskManager* / *MERN Task Management System*; `Profile.jsx` has disabled *Change Password* and *View Sessions* placeholders.

### Missing Test Coverage (Remaining for P0.5+)
- **Backend:** `sortBy` tests for `updatedAt`/`dueDate`/`priority`/`status`; `GET /api/health`; production `AUTH_COOKIE_SAME_SITE=lax` cookie test; `errorHandler` edge cases.
- **Frontend:** `Tasks` desktop filter visibility, pagination clicks, and clear-filter flow; `TaskCard` delete confirmation & error handling; `Dashboard` error state & retry; `Layout` active nav links; `api.js` 401 `taskflow:auth-expired` interceptor.

---

## 9. Current Git Branch & Working-Tree Status

- **Branch:** `main` (tracking `origin/main`, up to date)
- **HEAD commit:** `b85f0803` — `Initial commit: Task Manager project`
- **Recent commits:**
  - `b85f0803` Initial commit: Task Manager project
  - `63b82064` fix api proxy and spa routing
  - `d85036ec` fix vercel spa routing
  - `b4400d88` protect environment variables
  - `cd7a8070` new commit
- **Staged changes:** None
- **Uncommitted changes:** 28 modified tracked files + 12 untracked files/directories (all P0.1–P0.4 work)
- **Secrets check:** `.env` files are gitignored and were not read or included in this report.

---

## 10. Exact Next Development Task

1. Review the uncommitted diff summary for P0.1–P0.4 and create clean commit(s) (keeping `node_modules/` and `dist/` noise out of the commit).
2. Begin **P0.5 — UI/UX & Repository Cleanup**: fix `Tasks.jsx` desktop filter visibility (`sm:hidden`), `Tasks.jsx` clear-search padding (`pr-10`), `Layout.jsx` `NavLink` props, `Dashboard.jsx` `Pending`/`Overdue` links, add `Urgent` stat card, add favicon, add `.gitattributes`, and untrack `node_modules/` & `frontend/dist/`.

---

## 11. Recommended Development Roadmap

1. **Commit P0.1–P0.4 baseline** after reviewing diff summary.
2. **P0.5 — UI/UX & Repository Cleanup:** Fix `Tasks.jsx` desktop filter visibility (`sm:hidden`), `Tasks.jsx` clear-search padding (`pr-10`), `Layout.jsx` `NavLink` props, `Dashboard.jsx` `Pending`/`Overdue` links, add `Urgent` stat card, remove unused code/favicon gap, add `.gitattributes`, and stop tracking `node_modules/` & `dist/` in Git.
3. **P0.6 — Security & Reliability Hardening:** Add `helmet`, auth rate limiting, startup `JWT_SECRET` validation, 404 JSON handler, safe production 500 errors, MongoDB indexes on `Task`, and remove/fix unused `authorize()` helper.
4. **P0.7 — Quality Tooling & CI:** Add ESLint/Prettier scripts and GitHub Actions workflow running backend tests, frontend tests, lint, and build.
5. **P1 — TaskFlow Pro Core Features:** Align branding to TaskFlow Pro, add backend/frontend `pending` & `overdue` filters, improve Redux cache/refetch consistency after mutations, implement password change & profile update flows, and add richer dashboard insights.
