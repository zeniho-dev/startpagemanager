# TabOS - Self-Hosted Tab & Bookmark Manager

A self-hosted web application for managing browser tabs and bookmarks with multi-user support, Google OAuth authentication, and browser extension sync.

## Features

- Google OAuth authentication (no passwords)
- Hierarchical bookmark groups/folders
- Import/Export (JSON and HTML bookmark formats)
- Browser extension for quick tab saving
- Multi-user support
- Responsive web interface

## Tech Stack

- **Backend**: Rust (Axum) + SQLite
- **Frontend**: React + TypeScript + TailwindCSS
- **Auth**: Google OAuth 2.0
- **Extension**: WebExtension API (Chrome/Firefox)

## Quick Start

### Prerequisites

- [Rust](https://rustup.rs/) (1.70+)
- [Node.js](https://nodejs.org/) (18+)
- Google OAuth credentials ([Create here](https://console.cloud.google.com/apis/credentials))

### Development Setup

1. **Clone the repository**
   ```bash
   git clone <repo-url>
   cd tabos
   ```

2. **Set up the backend**
   ```bash
   cd backend
   cp .env.example .env
   # Edit .env with your Google OAuth credentials
   cargo run
   ```

3. **Set up the frontend** (in a new terminal)
   ```bash
   cd frontend
   npm install
   npm run dev
   ```

4. **Access the app**
   - Frontend: http://localhost:5173
   - Backend API: http://localhost:3000

### Environment Variables

Create a `.env` file in the `backend` directory:

```env
DATABASE_URL=sqlite:./data/tabos.db
JWT_SECRET=your-super-secret-jwt-key-change-me
GOOGLE_CLIENT_ID=your-google-client-id
GOOGLE_CLIENT_SECRET=your-google-client-secret
GOOGLE_REDIRECT_URI=http://localhost:3000/auth/google/callback
FRONTEND_URL=http://localhost:5173
PORT=3000
```

### Google OAuth Setup

1. Go to [Google Cloud Console](https://console.cloud.google.com/apis/credentials)
2. Create a new project or select existing
3. Go to "Credentials" > "Create Credentials" > "OAuth client ID"
4. Select "Web application"
5. Add authorized redirect URIs:
   - For development: `http://localhost:3000/auth/google/callback`
   - For production: `https://your-domain.com/auth/google/callback`
6. Copy the Client ID and Client Secret to your `.env` file

## Docker Deployment

1. **Create a `.env` file**
   ```env
   JWT_SECRET=your-production-secret
   GOOGLE_CLIENT_ID=your-client-id
   GOOGLE_CLIENT_SECRET=your-client-secret
   GOOGLE_REDIRECT_URI=https://your-domain.com/auth/google/callback
   FRONTEND_URL=https://your-domain.com
   ```

2. **Build and run**
   ```bash
   docker-compose up -d
   ```

3. **Access at** http://localhost:3000

## Browser Extension

1. **Build the extension** (icons need to be generated)
   ```bash
   cd extension/icons
   # Generate PNGs from icon.svg (see icons/README.md)
   ```

2. **Load in Chrome**
   - Go to `chrome://extensions`
   - Enable "Developer mode"
   - Click "Load unpacked"
   - Select the `extension` folder

3. **Configure**
   - Click the extension icon
   - Enter your TabOS server URL
   - Generate an API token from TabOS settings and paste it

## API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | /auth/login | Initiate Google OAuth |
| GET | /auth/google/callback | OAuth callback |
| GET | /auth/me | Current user info |
| POST | /auth/logout | Logout |
| GET/POST | /auth/tokens | List/Create API tokens |
| DELETE | /auth/tokens/:id | Delete API token |
| GET | /api/bookmarks | List bookmarks |
| POST | /api/bookmarks | Create bookmark |
| PATCH | /api/bookmarks/:id | Update bookmark |
| DELETE | /api/bookmarks/:id | Delete bookmark |
| POST | /api/bookmarks/bulk | Bulk create bookmarks |
| GET | /api/groups | List groups (tree) |
| GET | /api/groups/flat | List groups (flat) |
| POST | /api/groups | Create group |
| PATCH | /api/groups/:id | Update group |
| DELETE | /api/groups/:id | Delete group |
| POST | /api/groups/reorder | Reorder groups |
| POST | /api/sync | Sync tabs from extension |
| GET | /api/sync/state | Get full sync state |
| GET | /api/export | Export bookmarks |
| POST | /api/import | Import bookmarks |

## Project Structure

```
tabos/
├── backend/              # Rust API server
│   ├── src/
│   │   ├── main.rs       # Entry point
│   │   ├── config.rs     # Configuration
│   │   ├── db/           # Database schema
│   │   ├── auth/         # OAuth & JWT
│   │   ├── handlers/     # API handlers
│   │   └── models/       # Data models
│   └── .env.example
├── frontend/             # React webapp
│   ├── src/
│   │   ├── api/          # API client
│   │   ├── components/   # UI components
│   │   ├── stores/       # Zustand state
│   │   └── types/        # TypeScript types
│   └── package.json
├── extension/            # Browser extension
│   ├── manifest.json
│   ├── popup/
│   └── background.js
├── docker-compose.yml
├── Dockerfile
└── README.md
```

## License

MIT
