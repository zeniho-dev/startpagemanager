use axum::{
    extract::{Extension, State},
    http::StatusCode,
    Json,
};
use chrono::Utc;
use serde::{Deserialize, Serialize};
use uuid::Uuid;

use crate::auth::AuthUser;
use crate::handlers::AppState;
use crate::models::{Bookmark, BookmarkResponse, Group, GroupResponse};

#[derive(Debug, Deserialize)]
pub struct SyncRequest {
    pub tabs: Vec<SyncTab>,
    pub group_id: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct SyncTab {
    pub url: String,
    pub title: String,
    pub favicon: Option<String>,
}

#[derive(Debug, Serialize)]
pub struct SyncResponse {
    pub created: usize,
    pub bookmarks: Vec<BookmarkResponse>,
}

#[derive(Debug, Serialize)]
pub struct SyncState {
    pub groups: Vec<GroupResponse>,
    pub bookmarks: Vec<BookmarkResponse>,
}

pub async fn sync_tabs(
    State(state): State<AppState>,
    Extension(auth_user): Extension<AuthUser>,
    Json(req): Json<SyncRequest>,
) -> Result<Json<SyncResponse>, (StatusCode, String)> {
    let mut bookmarks = Vec::new();
    let now = Utc::now();

    for (i, tab) in req.tabs.into_iter().enumerate() {
        let id = Uuid::new_v4().to_string();

        let bookmark = sqlx::query_as::<_, Bookmark>(
            r#"
            INSERT INTO bookmarks (id, user_id, group_id, url, title, favicon, position, is_tab, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, TRUE, ?, ?)
            RETURNING *
            "#,
        )
        .bind(&id)
        .bind(&auth_user.0.id)
        .bind(&req.group_id)
        .bind(&tab.url)
        .bind(&tab.title)
        .bind(&tab.favicon)
        .bind(i as i32)
        .bind(now)
        .bind(now)
        .fetch_one(&state.pool)
        .await
        .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;

        bookmarks.push(bookmark.into());
    }

    Ok(Json(SyncResponse {
        created: bookmarks.len(),
        bookmarks,
    }))
}

pub async fn get_sync_state(
    State(state): State<AppState>,
    Extension(auth_user): Extension<AuthUser>,
) -> Result<Json<SyncState>, (StatusCode, String)> {
    let groups = sqlx::query_as::<_, Group>(
        "SELECT * FROM groups WHERE user_id = ? ORDER BY position ASC"
    )
    .bind(&auth_user.0.id)
    .fetch_all(&state.pool)
    .await
    .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;

    let bookmarks = sqlx::query_as::<_, Bookmark>(
        "SELECT * FROM bookmarks WHERE user_id = ? ORDER BY position ASC"
    )
    .bind(&auth_user.0.id)
    .fetch_all(&state.pool)
    .await
    .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;

    Ok(Json(SyncState {
        groups: groups.into_iter().map(|g| g.into()).collect(),
        bookmarks: bookmarks.into_iter().map(|b| b.into()).collect(),
    }))
}
