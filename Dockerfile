# Build stage for backend
FROM rust:1.75-bookworm AS backend-builder

WORKDIR /app/backend

# Copy manifests first for caching
COPY backend/Cargo.toml backend/Cargo.lock* ./

# Create dummy src for dependency caching
RUN mkdir src && echo "fn main() {}" > src/main.rs
RUN cargo build --release
RUN rm -rf src

# Copy actual source
COPY backend/src ./src

# Build the actual binary
RUN touch src/main.rs && cargo build --release

# Build stage for frontend
FROM node:20-alpine AS frontend-builder

WORKDIR /app/frontend

# Copy package files first
COPY frontend/package*.json ./

# Install dependencies
RUN npm install

# Copy source
COPY frontend/ ./

# Build
RUN npm run build

# Runtime stage
FROM debian:bookworm-slim

# Install runtime dependencies
RUN apt-get update && apt-get install -y \
    ca-certificates \
    libssl3 \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Copy backend binary
COPY --from=backend-builder /app/backend/target/release/tabos-backend /app/tabos-backend

# Copy frontend build
COPY --from=frontend-builder /app/frontend/dist /app/static

# Create data directory
RUN mkdir -p /app/data

# Expose port
EXPOSE 3000

# Set environment variables
ENV DATABASE_URL=sqlite:/app/data/tabos.db
ENV RUST_LOG=info

# Run the server
CMD ["/app/tabos-backend"]
