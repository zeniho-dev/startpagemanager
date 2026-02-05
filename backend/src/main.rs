mod auth;
mod config;
mod db;
mod handlers;
mod models;

use axum::{
    middleware,
    routing::{delete, get, patch, post},
    Router,
};
use std::net::SocketAddr;
use std::path::PathBuf;
use tower_http::cors::{Any, CorsLayer};
use tower_http::services::{ServeDir, ServeFile};
use tower_http::trace::TraceLayer;
use tracing_subscriber::{layer::SubscriberExt, util::SubscriberInitExt};

use crate::auth::{auth_middleware, AuthState};
use crate::config::Config;
use crate::handlers::{AppState, *};

#[tokio::main]
async fn main() {
    // Initialize tracing
    tracing_subscriber::registry()
        .with(tracing_subscriber::EnvFilter::new(
            std::env::var("RUST_LOG").unwrap_or_else(|_| "info".into()),
        ))
        .with(tracing_subscriber::fmt::layer())
        .init();

    // Load configuration
    let config = Config::from_env();

    // Initialize database
    let pool = db::init_pool(&config.database_url)
        .await
        .expect("Failed to initialize database");

    tracing::info!("Database initialized");

    // Create app state
    let app_state = AppState {
        pool: pool.clone(),
        config: config.clone(),
    };

    let auth_state = AuthState {
        pool: pool.clone(),
        jwt_secret: config.jwt_secret.clone(),
    };

    // CORS configuration
    let cors = CorsLayer::new()
        .allow_origin(Any)
        .allow_methods(Any)
        .allow_headers(Any);

    // Public routes (no auth required)
    let public_routes = Router::new()
        .route("/auth/login", get(login))
        .route("/auth/google/callback", get(callback))
        .with_state(app_state.clone());

    // Protected routes (auth required)
    let protected_routes = Router::new()
        .route("/auth/me", get(me))
        .route("/auth/logout", post(logout))
        .route("/auth/tokens", get(list_api_tokens))
        .route("/auth/tokens", post(create_api_token))
        .route("/auth/tokens/:id", delete(delete_api_token))
        .route("/api/bookmarks", get(list_bookmarks))
        .route("/api/bookmarks", post(create_bookmark))
        .route("/api/bookmarks/bulk", post(bulk_create_bookmarks))
        .route("/api/bookmarks/:id", get(get_bookmark))
        .route("/api/bookmarks/:id", patch(update_bookmark))
        .route("/api/bookmarks/:id", delete(delete_bookmark))
        .route("/api/groups", get(list_groups))
        .route("/api/groups/flat", get(list_groups_flat))
        .route("/api/groups", post(create_group))
        .route("/api/groups/reorder", post(reorder_groups))
        .route("/api/groups/:id", get(get_group))
        .route("/api/groups/:id", patch(update_group))
        .route("/api/groups/:id", delete(delete_group))
        .route("/api/sync", post(sync_tabs))
        .route("/api/sync/state", get(get_sync_state))
        .route("/api/export", get(export_bookmarks))
        .route("/api/import", post(import_bookmarks))
        .layer(middleware::from_fn_with_state(auth_state.clone(), auth_middleware))
        .with_state(app_state.clone());

    // Static file serving for production
    let static_dir = PathBuf::from("./static");
    let serve_static = if static_dir.exists() {
        Some(
            ServeDir::new(&static_dir)
                .not_found_service(ServeFile::new(static_dir.join("index.html"))),
        )
    } else {
        None
    };

    // Combine routes
    let mut app = Router::new()
        .merge(public_routes)
        .merge(protected_routes)
        .layer(cors)
        .layer(TraceLayer::new_for_http());

    // Add static file serving if available
    if let Some(serve) = serve_static {
        app = app.fallback_service(serve);
    }

    // Start server
    let addr = SocketAddr::from(([0, 0, 0, 0], config.server_port));
    tracing::info!("Starting server on {}", addr);

    let listener = tokio::net::TcpListener::bind(addr).await.unwrap();
    axum::serve(listener, app).await.unwrap();
}
