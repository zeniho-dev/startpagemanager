use axum::{
    extract::{Extension, Query, State},
    http::{header, StatusCode},
    response::{IntoResponse, Redirect, Response},
    Json,
};
use axum_extra::extract::cookie::{Cookie, SameSite};
use serde::{Deserialize, Serialize};
use sqlx::SqlitePool;
use uuid::Uuid;

use crate::auth::{
    create_jwt, create_oauth_client, exchange_code, get_auth_url, get_user_info,
    hash_token, AuthUser,
};
use crate::config::Config;
use crate::models::{ApiToken, ApiTokenResponse, User, UserResponse};

#[derive(Clone)]
pub struct AppState {
    pub pool: SqlitePool,
    pub config: Config,
}

#[derive(Deserialize)]
pub struct AuthCallback {
    pub code: String,
}

#[derive(Deserialize)]
pub struct CreateTokenRequest {
    pub name: Option<String>,
}

#[derive(Serialize)]
pub struct CreateTokenResponse {
    pub token: String,
    pub id: String,
}

pub async fn login(State(state): State<AppState>) -> impl IntoResponse {
    let client = create_oauth_client(&state.config);
    let (auth_url, _csrf_token) = get_auth_url(&client);
    Redirect::temporary(&auth_url)
}

pub async fn callback(
    State(state): State<AppState>,
    Query(params): Query<AuthCallback>,
) -> Result<Response, (StatusCode, String)> {
    let client = create_oauth_client(&state.config);

    // Exchange code for access token
    let access_token = exchange_code(&client, &params.code)
        .await
        .map_err(|e| (StatusCode::BAD_REQUEST, e.to_string()))?;

    // Get user info from Google
    let google_user = get_user_info(&access_token)
        .await
        .map_err(|e| (StatusCode::BAD_REQUEST, e.to_string()))?;

    // Create or update user
    let user_id = Uuid::new_v4().to_string();
    let user = sqlx::query_as::<_, User>(
        r#"
        INSERT INTO users (id, google_id, email, name, avatar_url)
        VALUES (?, ?, ?, ?, ?)
        ON CONFLICT(google_id) DO UPDATE SET
            email = excluded.email,
            name = excluded.name,
            avatar_url = excluded.avatar_url,
            updated_at = CURRENT_TIMESTAMP
        RETURNING *
        "#,
    )
    .bind(&user_id)
    .bind(&google_user.id)
    .bind(&google_user.email)
    .bind(&google_user.name)
    .bind(&google_user.picture)
    .fetch_one(&state.pool)
    .await
    .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;

    // Create JWT
    let token = create_jwt(&user.id, &state.config.jwt_secret)
        .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;

    // Set cookie and redirect to frontend
    let cookie = Cookie::build(("token", token.clone()))
        .path("/")
        .http_only(true)
        .same_site(SameSite::Lax)
        .max_age(time::Duration::days(7))
        .build();

    let redirect_url = format!("{}?token={}", state.config.frontend_url, token);

    Ok((
        [(header::SET_COOKIE, cookie.to_string())],
        Redirect::temporary(&redirect_url),
    )
        .into_response())
}

pub async fn me(Extension(auth_user): Extension<AuthUser>) -> Json<UserResponse> {
    Json(auth_user.0.into())
}

pub async fn logout() -> impl IntoResponse {
    let cookie = Cookie::build(("token", ""))
        .path("/")
        .http_only(true)
        .max_age(time::Duration::seconds(0))
        .build();

    (
        [(header::SET_COOKIE, cookie.to_string())],
        StatusCode::OK,
    )
}

pub async fn create_api_token(
    State(state): State<AppState>,
    Extension(auth_user): Extension<AuthUser>,
    Json(req): Json<CreateTokenRequest>,
) -> Result<Json<CreateTokenResponse>, (StatusCode, String)> {
    let token = Uuid::new_v4().to_string();
    let token_hash = hash_token(&token);
    let token_id = Uuid::new_v4().to_string();

    sqlx::query(
        "INSERT INTO api_tokens (id, user_id, token_hash, name) VALUES (?, ?, ?, ?)"
    )
    .bind(&token_id)
    .bind(&auth_user.0.id)
    .bind(&token_hash)
    .bind(&req.name)
    .execute(&state.pool)
    .await
    .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;

    Ok(Json(CreateTokenResponse {
        token,
        id: token_id,
    }))
}

pub async fn list_api_tokens(
    State(state): State<AppState>,
    Extension(auth_user): Extension<AuthUser>,
) -> Result<Json<Vec<ApiTokenResponse>>, (StatusCode, String)> {
    let tokens = sqlx::query_as::<_, ApiToken>(
        "SELECT * FROM api_tokens WHERE user_id = ? ORDER BY created_at DESC"
    )
    .bind(&auth_user.0.id)
    .fetch_all(&state.pool)
    .await
    .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;

    Ok(Json(tokens.into_iter().map(|t| t.into()).collect()))
}

pub async fn delete_api_token(
    State(state): State<AppState>,
    Extension(auth_user): Extension<AuthUser>,
    axum::extract::Path(token_id): axum::extract::Path<String>,
) -> Result<StatusCode, (StatusCode, String)> {
    let result = sqlx::query(
        "DELETE FROM api_tokens WHERE id = ? AND user_id = ?"
    )
    .bind(&token_id)
    .bind(&auth_user.0.id)
    .execute(&state.pool)
    .await
    .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;

    if result.rows_affected() == 0 {
        return Err((StatusCode::NOT_FOUND, "Token not found".to_string()));
    }

    Ok(StatusCode::NO_CONTENT)
}
