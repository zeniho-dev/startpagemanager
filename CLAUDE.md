# TabOS - Self-Hosted Tab & Bookmark Manager

## Project Status: WORKING

The application is fully implemented and functional.

## Quick Start

```bash
# Backend (terminal 1)
cd backend
cargo run

# Frontend (terminal 2)
cd frontend
npm run dev
```

- Frontend: http://localhost:5173
- Backend: http://localhost:3000

## Architecture

```
┌─────────────────┐     ┌─────────────────┐     ┌─────────────────┐
│  Browser Ext    │────▶│   Rust API      │────▶│    SQLite       │
└─────────────────┘     │   (Axum)        │     │    Database     │
                        └─────────────────┘     └─────────────────┘
┌─────────────────┐            │
│  React WebApp   │────────────┘
└─────────────────┘
```

## Tech Stack

- **Backend**: Rust + Axum + SQLite (sqlx) + JWT auth
- **Frontend**: React 18 + TypeScript + Vite + TailwindCSS + Zustand
- **Auth**: Google OAuth 2.0
- **Extension**: WebExtension API (Manifest V3)

## Project Structure

```
tabos/
├── backend/           # Rust API server
│   ├── src/
│   │   ├── main.rs
│   │   ├── config.rs
│   │   ├── db/        # SQLite schema & init
│   │   ├── auth/      # Google OAuth, JWT, middleware
│   │   ├── handlers/  # API endpoints
│   │   └── models/    # Data structures
│   ├── data/          # SQLite database (created at runtime)
│   ├── .env           # Configuration (not in git)
│   └── README.md
├── frontend/          # React SPA
│   ├── src/
│   │   ├── api/       # HTTP client
│   │   ├── components/
│   │   ├── pages/
│   │   ├── stores/    # Zustand state
│   │   └── types/
│   ├── dist/          # Production build
│   └── README.md
├── extension/         # Browser extension
│   ├── manifest.json
│   ├── popup/
│   ├── background.js
│   └── README.md
├── Dockerfile
├── docker-compose.yml
└── README.md
```

## Configuration

Backend requires `.env` file with:
- `DATABASE_URL` - SQLite path (default: `sqlite:./data/tabos.db`)
- `JWT_SECRET` - Session token secret
- `GOOGLE_CLIENT_ID` - From Google Cloud Console
- `GOOGLE_CLIENT_SECRET` - From Google Cloud Console
- `GOOGLE_REDIRECT_URI` - OAuth callback (http://localhost:3000/auth/google/callback)
- `FRONTEND_URL` - Frontend URL for redirects (http://localhost:5173)

## Key Implementation Details

### Auth Flow
1. User clicks "Login with Google" → `/auth/login`
2. Backend redirects to Google OAuth
3. Google redirects to `/auth/google/callback`
4. Backend creates JWT, redirects to frontend with `?token=...`
5. Frontend stores token in localStorage

### API Authentication
- JWT tokens in `Authorization: Bearer <token>` header
- API tokens (for extension) also supported
- Auth middleware in `backend/src/auth/middleware.rs`

### Database
- SQLite with auto-creation (`?mode=rwc`)
- Schema in `backend/src/db/schema.sql`
- Tables: users, groups, bookmarks, api_tokens

## Recent Fixes Applied

1. **OpenSSL dependency** - Switched to `rustls-tls` for reqwest/oauth2
2. **SQLite creation** - Added `?mode=rwc` for auto-create
3. **CORS config** - Removed `allow_credentials(true)` with wildcard
4. **Auth redirect loop** - Removed `window.location.href` from API client 401 handler

## Build Commands

```bash
# Backend
cd backend && cargo build --release

# Frontend
cd frontend && npm run build
# Output in frontend/dist/

# Docker
docker-compose up -d
```

## API Endpoints

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/auth/login` | GET | Initiate Google OAuth |
| `/auth/google/callback` | GET | OAuth callback |
| `/auth/me` | GET | Current user |
| `/auth/tokens` | GET/POST | API tokens |
| `/api/bookmarks` | GET/POST | List/Create bookmarks |
| `/api/bookmarks/:id` | GET/PATCH/DELETE | Bookmark CRUD |
| `/api/groups` | GET/POST | List/Create groups |
| `/api/groups/:id` | GET/PATCH/DELETE | Group CRUD |
| `/api/sync` | POST | Sync tabs from extension |
| `/api/export` | GET | Export bookmarks |
| `/api/import` | POST | Import bookmarks |

## Extension Setup

1. Generate icons from `extension/icons/icon.svg`
2. Load unpacked in `chrome://extensions`
3. Get API token from TabOS settings
4. Connect extension to server
