# TabOS Backend

Rust API server for TabOS - a self-hosted tab and bookmark manager.

## Prerequisites

- [Rust](https://rustup.rs/) 1.70 or later
- SQLite 3
- Google OAuth 2.0 credentials

## Installation

1. **Clone and navigate to backend**
   ```bash
   cd tabos/backend
   ```

2. **Copy environment file**
   ```bash
   cp .env.example .env
   ```

3. **Configure environment variables** (see Configuration section)

4. **Build the project**
   ```bash
   cargo build --release
   ```

## Configuration

Edit the `.env` file with your settings:

```env
# Database path (SQLite)
DATABASE_URL=sqlite:./data/tabos.db

# JWT secret for session tokens (generate a secure random string)
# Example: openssl rand -base64 32
JWT_SECRET=your-super-secret-jwt-key-change-me

# Google OAuth 2.0 credentials
# Get these from https://console.cloud.google.com/apis/credentials
GOOGLE_CLIENT_ID=your-google-client-id.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=your-google-client-secret

# OAuth callback URL (must match Google Console configuration)
GOOGLE_REDIRECT_URI=http://localhost:3000/auth/google/callback

# Frontend URL (for CORS and OAuth redirects)
FRONTEND_URL=http://localhost:5173

# Server port
PORT=3000
```

### Google OAuth Setup

1. Go to [Google Cloud Console](https://console.cloud.google.com/)
2. Create a new project or select an existing one
3. Navigate to **APIs & Services** > **Credentials**
4. Click **Create Credentials** > **OAuth client ID**
5. Select **Web application**
6. Add authorized redirect URIs:
   - Development: `http://localhost:3000/auth/google/callback`
   - Production: `https://your-domain.com/auth/google/callback`
7. Copy the **Client ID** and **Client Secret** to your `.env` file

## Running

### Development

```bash
cargo run
```

The server starts at `http://localhost:3000` (or your configured PORT).

### Production

```bash
# Build release binary
cargo build --release

# Run the binary
./target/release/tabos-backend
```

### With Static Files (Single Binary Deployment)

Place your frontend build in a `static/` directory next to the binary:

```
tabos-backend
static/
  index.html
  assets/
    ...
```

The server will automatically serve static files and fall back to `index.html` for SPA routing.

## API Endpoints

### Authentication

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/auth/login` | Initiate Google OAuth flow |
| GET | `/auth/google/callback` | OAuth callback handler |
| GET | `/auth/me` | Get current user info |
| POST | `/auth/logout` | Clear session |
| GET | `/auth/tokens` | List API tokens |
| POST | `/auth/tokens` | Create new API token |
| DELETE | `/auth/tokens/:id` | Delete API token |

### Bookmarks

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/bookmarks` | List bookmarks (supports `?group_id=`, `?is_tab=`, `?search=`) |
| POST | `/api/bookmarks` | Create bookmark |
| GET | `/api/bookmarks/:id` | Get bookmark |
| PATCH | `/api/bookmarks/:id` | Update bookmark |
| DELETE | `/api/bookmarks/:id` | Delete bookmark |
| POST | `/api/bookmarks/bulk` | Bulk create bookmarks |

### Groups

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/groups` | List groups (tree structure) |
| GET | `/api/groups/flat` | List groups (flat array) |
| POST | `/api/groups` | Create group |
| GET | `/api/groups/:id` | Get group |
| PATCH | `/api/groups/:id` | Update group |
| DELETE | `/api/groups/:id` | Delete group |
| POST | `/api/groups/reorder` | Reorder groups |

### Sync (for browser extension)

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/sync` | Sync tabs from extension |
| GET | `/api/sync/state` | Get full sync state |

### Import/Export

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/export?format=json` | Export bookmarks as JSON |
| GET | `/api/export?format=html` | Export bookmarks as HTML (browser format) |
| POST | `/api/import` | Import bookmarks |

## Authentication

The API supports two authentication methods:

### 1. JWT Token (Web App)

After OAuth login, a JWT token is returned. Include it in requests:

```
Authorization: Bearer <jwt-token>
```

Or as a cookie named `token`.

### 2. API Token (Browser Extension)

Generate an API token from the web app settings. Use it the same way:

```
Authorization: Bearer <api-token>
```

## Database

SQLite database is automatically created at the path specified in `DATABASE_URL`. The schema is applied on first run.

### Database Location

- Development: `./data/tabos.db`
- Docker: `/app/data/tabos.db` (mount as volume)

### Backup

Simply copy the SQLite database file:

```bash
cp ./data/tabos.db ./data/tabos-backup-$(date +%Y%m%d).db
```

## Docker Deployment

### Using the main Dockerfile (includes frontend)

```bash
# From project root
docker build -t tabos .
docker run -p 3000:3000 \
  -e JWT_SECRET=your-secret \
  -e GOOGLE_CLIENT_ID=your-id \
  -e GOOGLE_CLIENT_SECRET=your-secret \
  -v tabos-data:/app/data \
  tabos
```

### Backend-only Docker

Create `Dockerfile` in backend directory:

```dockerfile
FROM rust:1.75-bookworm AS builder
WORKDIR /app
COPY . .
RUN cargo build --release

FROM debian:bookworm-slim
RUN apt-get update && apt-get install -y ca-certificates && rm -rf /var/lib/apt/lists/*
COPY --from=builder /app/target/release/tabos-backend /app/tabos-backend
WORKDIR /app
RUN mkdir -p /app/data
EXPOSE 3000
CMD ["/app/tabos-backend"]
```

## Logging

Set the `RUST_LOG` environment variable to control log levels:

```bash
# Debug logging
RUST_LOG=debug cargo run

# Info only (default)
RUST_LOG=info cargo run

# Specific module logging
RUST_LOG=tabos_backend=debug,tower_http=info cargo run
```

## Troubleshooting

### "Failed to initialize database"

- Check that the parent directory for `DATABASE_URL` exists
- Ensure write permissions for the database path

### OAuth errors

- Verify `GOOGLE_REDIRECT_URI` matches exactly in Google Console
- Check that `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` are correct
- Ensure the OAuth consent screen is configured

### CORS issues

- Check that `FRONTEND_URL` is set correctly
- For development, the frontend proxy should handle this

## License

MIT
