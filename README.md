# MERN Task Management System

A full-stack task management application built with the MERN stack (MongoDB, Express, React, Node.js) featuring JWT authentication, task CRUD operations, search, filtering, sorting, and pagination.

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

## Running Tests

The backend tests use an isolated in-memory MongoDB instance and test-only JWT
settings; they do not connect to either `.env` database. Run each suite from
its application directory. The first backend run downloads the pinned MongoDB
7.0.14 test binary to the operating system temporary directory.

```bash
cd backend
npm test

cd ../frontend
npm test
```

## API Endpoints

### Authentication
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/auth/register` | Register new user |
| POST | `/api/auth/login` | Login user |
| POST | `/api/auth/logout` | Logout user and clear the session cookie |
| GET | `/api/auth/me` | Get current user |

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
| status | string | Filter by status (todo, in_progress, completed) |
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
| JWT_SECRET | JWT signing secret |
| JWT_EXPIRE | JWT expiration time; defaults to `1d` |
| JWT_COOKIE_EXPIRE | Optional cookie lifetime upper bound in days |
| CLIENT_URLS | Comma-separated exact frontend origins allowed by CORS and CSRF checks |
| CLIENT_URL | Backward-compatible single-origin setting when `CLIENT_URLS` is unset |
| AUTH_COOKIE_SAME_SITE | Cookie SameSite policy (`lax` in development; `none` by default in production; use `lax` with the same-origin Vercel proxy) |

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