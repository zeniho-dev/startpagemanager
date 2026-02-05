# TabOS Frontend

React web application for TabOS - a self-hosted tab and bookmark manager.

## Prerequisites

- [Node.js](https://nodejs.org/) 18 or later
- npm or yarn

## Installation

```bash
cd tabos/frontend
npm install
```

## Development

### Running the Dev Server

```bash
npm run dev
```

The development server starts at `http://localhost:5173` with hot module replacement.

### API Proxy

During development, API requests are proxied to the backend. Configure the proxy in `vite.config.ts`:

```typescript
server: {
  port: 5173,
  proxy: {
    '/api': {
      target: 'http://localhost:3000',
      changeOrigin: true,
    },
    '/auth': {
      target: 'http://localhost:3000',
      changeOrigin: true,
    },
  },
},
```

Change `target` if your backend runs on a different port or host.

## Configuration

### Environment Variables

Create a `.env` file for environment-specific settings:

```env
# API base URL (only needed if not using proxy)
VITE_API_URL=http://localhost:3000
```

For production builds, use `.env.production`:

```env
VITE_API_URL=https://your-api-domain.com
```

### API Client Configuration

The API client is configured in `src/api/client.ts`. By default, it uses relative URLs which work with:
- Development proxy
- Same-origin deployment (frontend served by backend)

For cross-origin deployments, modify the `API_BASE` constant:

```typescript
const API_BASE = import.meta.env.VITE_API_URL || '';
```

## Building for Production

```bash
npm run build
```

Output is generated in the `dist/` directory:

```
dist/
├── index.html
├── assets/
│   ├── index-[hash].js
│   └── index-[hash].css
└── favicon.svg
```

### Preview Production Build

```bash
npm run preview
```

Serves the production build locally at `http://localhost:4173`.

## Deployment Options

### Option 1: Served by Backend (Recommended)

Copy the `dist/` contents to the backend's `static/` directory:

```bash
npm run build
cp -r dist/* ../backend/static/
```

The Rust backend will serve static files and handle SPA routing automatically.

### Option 2: Static File Hosting

Deploy the `dist/` folder to any static hosting service:

- **Nginx**
- **Apache**
- **Netlify**
- **Vercel**
- **CloudFlare Pages**
- **AWS S3 + CloudFront**

#### Nginx Configuration

```nginx
server {
    listen 80;
    server_name tabos.example.com;
    root /var/www/tabos;
    index index.html;

    # SPA routing - serve index.html for all routes
    location / {
        try_files $uri $uri/ /index.html;
    }

    # Proxy API requests to backend
    location /api {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
    }

    location /auth {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
    }

    # Cache static assets
    location /assets {
        expires 1y;
        add_header Cache-Control "public, immutable";
    }
}
```

#### Apache Configuration

```apache
<VirtualHost *:80>
    ServerName tabos.example.com
    DocumentRoot /var/www/tabos

    <Directory /var/www/tabos>
        RewriteEngine On
        RewriteBase /
        RewriteRule ^index\.html$ - [L]
        RewriteCond %{REQUEST_FILENAME} !-f
        RewriteCond %{REQUEST_FILENAME} !-d
        RewriteRule . /index.html [L]
    </Directory>

    # Proxy API requests
    ProxyPass /api http://localhost:3000/api
    ProxyPassReverse /api http://localhost:3000/api
    ProxyPass /auth http://localhost:3000/auth
    ProxyPassReverse /auth http://localhost:3000/auth
</VirtualHost>
```

### Option 3: Docker

The main project Dockerfile builds both frontend and backend together. For frontend-only:

```dockerfile
FROM node:20-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm install
COPY . .
RUN npm run build

FROM nginx:alpine
COPY --from=builder /app/dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
```

## Project Structure

```
frontend/
├── src/
│   ├── main.tsx              # Entry point
│   ├── App.tsx               # Root component with routing
│   ├── index.css             # Global styles (Tailwind)
│   ├── api/
│   │   ├── client.ts         # HTTP client
│   │   └── index.ts          # API functions
│   ├── components/
│   │   ├── Layout/           # App shell with header
│   │   ├── Sidebar/          # Group navigation tree
│   │   ├── BookmarkList/     # Main bookmark view
│   │   ├── BookmarkCard/     # Individual bookmark display
│   │   └── ImportExport/     # Import/export modal
│   ├── pages/
│   │   ├── Login.tsx         # Login page
│   │   └── Dashboard.tsx     # Main dashboard
│   ├── stores/
│   │   ├── authStore.ts      # Authentication state
│   │   └── bookmarkStore.ts  # Bookmarks & groups state
│   └── types/
│       └── index.ts          # TypeScript interfaces
├── public/
│   └── favicon.svg
├── index.html
├── package.json
├── tsconfig.json
├── vite.config.ts
├── tailwind.config.js
└── postcss.config.js
```

## Tech Stack

- **React 18** - UI framework
- **TypeScript** - Type safety
- **Vite** - Build tool
- **TailwindCSS** - Styling
- **Zustand** - State management
- **React Router** - Routing
- **Lucide React** - Icons

## Authentication Flow

1. User clicks "Continue with Google"
2. Redirected to `/auth/login` (backend)
3. Backend redirects to Google OAuth
4. After Google auth, callback to `/auth/google/callback`
5. Backend creates JWT and redirects to frontend with `?token=...`
6. Frontend stores token in localStorage
7. Token sent in `Authorization: Bearer <token>` header

## Features

- **Google OAuth** - Secure authentication
- **Group Management** - Create, rename, delete folders
- **Bookmark CRUD** - Add, edit, delete, move bookmarks
- **Search** - Filter bookmarks by title, URL, description
- **View Modes** - Grid or list layout
- **Import/Export** - JSON and HTML bookmark formats
- **API Tokens** - Generate tokens for browser extension

## Customization

### Styling

TailwindCSS is configured in `tailwind.config.js`. Modify or extend:

```javascript
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        primary: '#3b82f6',
        // Add custom colors
      },
    },
  },
  plugins: [],
}
```

### Adding Components

Components follow a simple structure:

```
components/
└── MyComponent/
    ├── MyComponent.tsx
    └── index.ts
```

## Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Start development server |
| `npm run build` | Build for production |
| `npm run preview` | Preview production build |

## Troubleshooting

### "Failed to fetch" errors

- Check that the backend is running
- Verify proxy configuration in `vite.config.ts`
- Check browser console for CORS errors

### OAuth redirect issues

- Ensure `FRONTEND_URL` is set correctly in backend
- Check Google OAuth redirect URIs match exactly

### Blank page after build

- Check browser console for errors
- Verify SPA routing is configured on your web server
- Ensure `index.html` is served for all routes

## License

MIT
