# TaskFlow Pro

A full-stack task management application built with the MERN stack (MongoDB, Express, React, Node.js) featuring HTTP-only cookie JWT authentication, task CRUD operations, search, filtering (`pending`, `overdue`, `priority`), sorting, pagination, and a dashboard overview.

## Features

### Authentication
- User registration with validation
- Secure login with JWT tokens
- HTTP-only cookie storage for tokens
- Protected routes
- Profile management
- Logout functionality

### Task Management
- Create, read, update, delete tasks
- Task ownership authorization
- Status tracking: Todo, In Progress, Completed
- Priority levels: Low, Medium, High, Urgent
- Due dates with overdue detection
- Search by title/description
- Filter by status and priority
- Sort by created/updated date, due date, priority, status, or title
- Pagination support

### Dashboard
- Task statistics overview
- Recent tasks preview
- Quick navigation to filtered views

### UI/UX
- Modern, responsive design with Tailwind CSS
- Mobile-first approach
- Toast notifications
- Loading states
- Form validation
- Accessible components

## Tech Stack

### Backend
- Node.js + Express
- MongoDB + Mongoose
- JWT + bcryptjs for authentication
- express-validator for validation
- cookie-parser for cookie handling

### Frontend
- React 18 + Vite
- React Router v6
- Redux Toolkit for state management
- Tailwind CSS for styling
- Axios for API requests
- React Hot Toast for notifications
- Heroicons for icons
- date-fns for date formatting

## Project Structure

```
task-manager/
├── backend/
│   ├── src/
│   │   ├── config/         # Database configuration
│   │   ├── controllers/    # Route controllers
│   │   ├── middleware/     # Custom middleware
│   │   ├── models/         # Mongoose models
│   │   ├── routes/         # API routes
│   │   └── server.js       # Entry point
│   ├── package.json
│   └── .env
└── frontend/
    ├── src/
    │   ├── components/     # Reusable components
    │   ├── hooks/          # Custom hooks
    │   ├── pages/          # Page components
    │   ├── services/       # API services
    │   ├── store/          # Redux store & slices
    │   ├── App.jsx         # Main app component
    │   └── main.jsx        # Entry point
    ├── package.json
    ├── vite.config.js
    ├── tailwind.config.js
    └── .env
```

## Getting Started

### Prerequisites
- Node.js 18+
- MongoDB 6+
- npm or yarn

### Backend Setup

1. Navigate to backend directory:
```bash
cd backend
```

2. Install dependencies:
```bash
npm install
```

3. Create `.env` file:
```env
NODE_ENV=development
PORT=5000
MONGO_URI=mongodb://localhost:27017/taskmanager
JWT_SECRET=replace-with-a-random-secret-at-least-32-characters
JWT_EXPIRE=1d
JWT_COOKIE_EXPIRE=1
CLIENT_URLS=http://localhost:5173
AUTH_COOKIE_SAME_SITE=lax
```

4. Start the development server:
```bash
npm run dev
```

### Frontend Setup

1. Navigate to frontend directory:
```bash
cd frontend
```

2. Install dependencies:
```bash
npm install
```

3. Start the development server:
```bash
npm run dev
```

4. Open http://localhost:5173 in your browser. If a local `frontend/.env`
already sets `VITE_API_URL`, point it at `http://localhost:5000/api` or unset
it to use Vite's local `/api` proxy. Avoid pointing local development at the
production API.

## Running Tests & Quality Checks

The backend tests use an isolated in-memory MongoDB instance and test-only JWT
settings; they do not connect to either `.env` database. Run checks from each
application directory (or with `npm --prefix backend` / `npm --prefix frontend`).
The first backend run downloads the pinned MongoDB 7.0.14 test binary to the
operating system temporary directory.

```bash
# Backend
npm --prefix backend run lint
npm --prefix backend run syntax-check
npm --prefix backend run typecheck
npm --prefix backend test

# Frontend
npm --prefix frontend run lint
npm --prefix frontend run typecheck
npm --prefix frontend test
npm --prefix frontend run build
```

## Developer Tooling, TypeScript Preparation & API Spec

- **Linting:** ESLint 9 flat config in `backend/eslint.config.js` and `frontend/eslint.config.js` (zero errors required in CI).
- **Formatting & Editor Defaults:** `.editorconfig`, `.prettierrc.json`, and `.prettierignore` at the repository root.
- **Gradual TypeScript Preparation:** `backend/tsconfig.json` and `frontend/tsconfig.json` enable `allowJs: true`, `noEmit: true`, and `strict: true` for future `.ts`/`.tsx` files. See [docs/TYPESCRIPT_MIGRATION.md](docs/TYPESCRIPT_MIGRATION.md).
- **OpenAPI Spec:** Existing REST endpoints, schemas, and cookie authentication are documented in [docs/openapi.yaml](docs/openapi.yaml).
- **CI/CD Workflows:**
  - `.github/workflows/ci.yml` runs lint, syntax check, typecheck, tests, and production build on pushes/PRs to `main`.
  - `.github/workflows/security-audit.yml` runs repository safety checks (no tracked `.env`, `node_modules/`, or `dist/`) and `npm audit --omit=dev --audit-level=high` on push/PR and weekly on Mondays.

## API Endpoints

### Authentication
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/auth/register` | Register new user |
| POST | `/api/auth/login` | Login user |
| POST | `/api/auth/logout` | Logout user and clear the session cookie |
| GET | `/api/auth/me` | Get current user |
| PUT | `/api/auth/me` | Update current user display name |
| PUT | `/api/auth/password` | Change password & revoke existing JWT sessions |
| POST | `/api/auth/forgot-password` | Request single-use password reset link (generic response) |
| POST | `/api/auth/reset-password` | Reset password with token & revoke existing JWT sessions |

### Tasks
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/tasks` | Get all tasks (with query params) |
| GET | `/api/tasks/dashboard` | Get dashboard statistics |
| GET | `/api/tasks/:id` | Get single task |
| POST | `/api/tasks` | Create new task |
| PUT | `/api/tasks/:id` | Update task |
| DELETE | `/api/tasks/:id` | Delete task |

### Task Query Parameters
| Parameter | Type | Description |
|-----------|------|-------------|
| search | string | Literal case-insensitive search in title/description; max 100 characters |
| overdue | string | Filter overdue tasks (`true` or `false`) |
| status | string | Filter by status (`todo`, `in_progress`, `completed`, or `pending` for `todo` + `in_progress`) |
| priority | string | Filter by priority (low, medium, high, urgent) |
| sortBy | string | Sort field (createdAt, updatedAt, dueDate, priority, status, title) |
| sortOrder | string | Sort order (asc, desc) |
| page | integer | Positive page number; default 1 |
| limit | integer | Items per page; default 10, maximum 100 |

Invalid task input or query parameters return `400` with a structured `errors`
array. Task IDs that are malformed return `400`; tasks not owned by the
authenticated user return `404`. The task list response includes `total` both
at the response root and inside `pagination`, along with `page`, `limit`, and
`totalPages`.

## Authentication and CSRF

Authentication uses an HTTP-only JWT cookie. Tokens are not returned in JSON,
stored in localStorage, or added to bearer headers. The cookie uses `Path=/`,
and `Secure` in production; its lifetime cannot exceed the JWT expiration.
Development defaults to `SameSite=Lax`. Production defaults to
`SameSite=None` because the configured frontend API URL may call the Render
backend from a separate Vercel site. The Vercel rewrite can instead proxy
`/api` through the frontend origin; when using that same-origin proxy, set
`AUTH_COOKIE_SAME_SITE=lax`.

Set `CLIENT_URLS` to the exact frontend origin or comma-separated approved
origins (for example, the local Vite origin and the deployed Vercel origin).
Credentialed CORS never uses a wildcard. Every state-changing request must
include an allowed `Origin`; requests with a missing or unapproved origin are
rejected. This strict Origin allowlist check is the CSRF defense; no separate
CSRF token is needed for the current JSON API and approved-origin architecture.

For direct cross-site API requests, keep `AUTH_COOKIE_SAME_SITE=none` and
production HTTPS enabled. Do not set `SameSite=None` for non-HTTPS production
traffic.

## Environment Variables

### Backend
| Variable | Description |
|----------|-------------|
| NODE_ENV | Environment (development/production) |
| PORT | Server port |
| MONGO_URI | MongoDB connection string |
| JWT_SECRET | JWT signing secret (min 32 chars in production) |
| JWT_EXPIRE | JWT expiration time; defaults to `1d` |
| JWT_COOKIE_EXPIRE | Optional cookie lifetime upper bound in days |
| CLIENT_URLS | Comma-separated exact frontend origins allowed by CORS and CSRF checks |
| CLIENT_URL | Backward-compatible single-origin setting when `CLIENT_URLS` is unset |
| AUTH_COOKIE_SAME_SITE | Cookie SameSite policy (`lax` in development; `none` by default in production; use `lax` with the same-origin Vercel proxy) |
| TRUST_PROXY | Express `trust proxy` setting (`false` in development; `1` by default in production for reverse proxies) |
| LOGIN_RATE_LIMIT_MAX | Max `POST /api/auth/login` requests per 15-minute window per IP (default `10`) |
| REGISTER_RATE_LIMIT_MAX | Max `POST /api/auth/register` requests per 15-minute window per IP (default `5`) |
| API_RATE_LIMIT_MAX | Max task/session API requests per 15-minute window per IP (default `300`) |
| CLOUDINARY_CLOUD_NAME | Optional Cloudinary cloud name for task file attachments |
| CLOUDINARY_API_KEY | Optional Cloudinary API key |
| CLOUDINARY_API_SECRET | Optional Cloudinary API secret (never exposed to frontend) |
| AI_PROVIDER | Optional AI provider (`openai` or `gemini`) |
| AI_API_KEY | Optional AI provider API key (never exposed to frontend) |
| AI_MODEL | Optional AI model name (`gpt-4o-mini` / `gemini-2.0-flash` defaults) |
| AI_BASE_URL | Optional custom base URL for OpenAI/Gemini-compatible APIs |
| EMAIL_PROVIDER | Optional email delivery provider (`resend` or `sendgrid`) |
| EMAIL_API_KEY | Optional email provider API key (never exposed to frontend) |
| EMAIL_FROM | Verified sender address for password reset & reminder emails |
| APP_URL | Public frontend base URL for password reset links |
| PASSWORD_RESET_TOKEN_MINUTES | Password reset token TTL in minutes (`5–60`, default `20`) |
| FORGOT_PASSWORD_RATE_LIMIT_MAX | Max reset requests per 15m per IP (default `5`) |
| RESET_PASSWORD_RATE_LIMIT_MAX | Max reset submissions per 15m per IP (default `10`) |
| DEV_EMAIL_OUTBOX_FILE | Dev-only optional local JSON file capturing outgoing emails |

## Docker & Full-Stack Deployment

- **Local Docker stack:** set `JWT_SECRET` in your shell or `.env`, then run `docker compose up --build` (serves MongoDB 7, Express backend on `:5000`, and Nginx-proxied React frontend on `:8080`).
- **Render backend blueprint:** `render.yaml` configures `taskflow-pro-backend` with `/api/health` checks and `sync: false` placeholders for secrets.
- **Vercel frontend:** `frontend/vercel.json` proxies `/api/*` to the deployed backend and handles SPA routing.
- **P1 data migration:** Run `node backend/src/scripts/migrateP1.js` once against an existing production database (idempotent; also executes lazily per user on `GET /api/workspaces`).

## Security Hardening

- **Startup environment validation:** `backend/src/config/env.js` validates `NODE_ENV`, `PORT`, `JWT_SECRET` (required; min 32 chars and non-placeholder in production), `MONGO_URI` (required in production with `mongodb://`/`mongodb+srv://`), `JWT_EXPIRE`, `JWT_COOKIE_EXPIRE`, `CLIENT_URLS`/`CLIENT_URL`, `AUTH_COOKIE_SAME_SITE`, `TRUST_PROXY`, and rate-limit values without logging secret values.
- **HTTP security headers:** Zero-dependency middleware sets `X-Content-Type-Options`, `X-Frame-Options: DENY`, `Referrer-Policy`, `X-DNS-Prefetch-Control`, `Permissions-Policy`, `Content-Security-Policy: default-src 'none'; frame-ancestors 'none'`, `Cross-Origin-Resource-Policy` (`same-site` or `cross-origin` when `SameSite=None`), and `Strict-Transport-Security` in production, while disabling `X-Powered-By`.
- **Rate limiting:** In-memory fixed-window limiter protects login (`10/15m`), registration (`5/15m`), and task/session endpoints (`300/15m`) with `RateLimit-*` / `Retry-After` headers and JSON `429` responses. For multi-instance horizontal scaling, replace the in-memory store with a shared store such as Redis.
- **Request & error safety:** JSON body size is capped at `100kb` (`413` when exceeded), malformed JSON returns `400`, unknown API routes return JSON `404`, unsafe query keys (`$`-prefixed, dotted, nested objects, prototype keys) return `400`, passwords are capped at `128` characters, and `5xx` responses are sanitized to `Internal server error` in production.
- **MongoDB indexes:** `Task` defines compound indexes on `{ user, createdAt }`, `{ user, status }`, `{ user, priority }`, and `{ user, dueDate }`.

### Frontend
| Variable | Description |
|----------|-------------|
| VITE_API_URL | Optional API base URL; defaults to `/api` and uses the Vite/Vercel proxy |

## Production Deployment

### Backend
1. Set `NODE_ENV=production`
2. Use a strong `JWT_SECRET`
3. Set `CLIENT_URLS` to the exact deployed frontend origin
4. Use MongoDB Atlas or production MongoDB instance
5. Run `npm start`

### Frontend
1. Run `npm run build`
2. Deploy `dist` folder to static hosting (Vercel, Netlify, etc.)
3. Configure environment variables

## License

MIT