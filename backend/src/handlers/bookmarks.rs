use axum::{
    extract::{Extension, Path, Query, State},
    http::StatusCode,
    Json,
};
use chrono::Utc;
use uuid::Uuid;

use crate::auth::AuthUser;
use crate::handlers::AppState;
use crate::models::{
    Bookmark, BookmarkQuery, BookmarkResponse, BulkCreateBookmarks, CreateBookmark, UpdateBookmark,
};

pub async fn list_bookmarks(
    State(state): State<AppState>,
    Extension(auth_user): Extension<AuthUser>,
    Query(query): Query<BookmarkQuery>,
) -> Result<Json<Vec<BookmarkResponse>>, (StatusCode, String)> {
    let mut sql = String::from(
        "SELECT * FROM bookmarks WHERE user_id = ?"
    );
    let mut bindings: Vec<String> = vec![auth_user.0.id.clone()];

    if let Some(group_id) = &query.group_id {
        if group_id == "null" || group_id.is_empty() {
            sql.push_str(" AND group_id IS NULL");
        } else {
            sql.push_str(" AND group_id = ?");
            bindings.push(group_id.clone());
        }
    }

    if let Some(is_tab) = query.is_tab {
        sql.push_str(" AND is_tab = ?");
        bindings.push(if is_tab { "1".to_string() } else { "0".to_string() });
    }

    if let Some(search) = &query.search {
        sql.push_str(" AND (title LIKE ? OR url LIKE ? OR description LIKE ?)");
        let pattern = format!("%{}%", search);
        bindings.push(pattern.clone());
        bindings.push(pattern.clone());
        bindings.push(pattern);
    }

    sql.push_str(" ORDER BY position ASC, created_at DESC");

    let mut query_builder = sqlx::query_as::<_, Bookmark>(&sql);
    for binding in bindings {
        query_builder = query_builder.bind(binding);
    }

    let bookmarks = query_builder
        .fetch_all(&state.pool)
        .await
        .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;

    Ok(Json(bookmarks.into_iter().map(|b| b.into()).collect()))
}

pub async fn create_bookmark(
    State(state): State<AppState>,
    Extension(auth_user): Extension<AuthUser>,
    Json(req): Json<CreateBookmark>,
) -> Result<Json<BookmarkResponse>, (StatusCode, String)> {
    let id = Uuid::new_v4().to_string();
    let now = Utc::now();

    // Get the next position
    let max_position: Option<i32> = sqlx::query_scalar(
        "SELECT MAX(position) FROM bookmarks WHERE user_id = ? AND group_id IS ?"
    )
    .bind(&auth_user.0.id)
    .bind(&req.group_id)
    .fetch_one(&state.pool)
    .await
    .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;

    let position = max_position.unwrap_or(0) + 1;

    let bookmark = sqlx::query_as::<_, Bookmark>(
        r#"
        INSERT INTO bookmarks (id, user_id, group_id, url, title, favicon, description, position, is_tab, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        RETURNING *
        "#,
    )
    .bind(&id)
    .bind(&auth_user.0.id)
    .bind(&req.group_id)
    .bind(&req.url)
    .bind(&req.title)
    .bind(&req.favicon)
    .bind(&req.description)
    .bind(position)
    .bind(req.is_tab.unwrap_or(false))
    .bind(now)
    .bind(now)
    .fetch_one(&state.pool)
    .await
    .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;

    Ok(Json(bookmark.into()))
}

pub async fn get_bookmark(
    State(state): State<AppState>,
    Extension(auth_user): Extension<AuthUser>,
    Path(id): Path<String>,
) -> Result<Json<BookmarkResponse>, (StatusCode, String)> {
    let bookmark = sqlx::query_as::<_, Bookmark>(
        "SELECT * FROM bookmarks WHERE id = ? AND user_id = ?"
    )
    .bind(&id)
    .bind(&auth_user.0.id)
    .fetch_optional(&state.pool)
    .await
    .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;

    match bookmark {
        Some(b) => Ok(Json(b.into())),
        None => Err((StatusCode::NOT_FOUND, "Bookmark not found".to_string())),
    }
}

pub async fn update_bookmark(
    State(state): State<AppState>,
    Extension(auth_user): Extension<AuthUser>,
    Path(id): Path<String>,
    Json(req): Json<UpdateBookmark>,
) -> Result<Json<BookmarkResponse>, (StatusCode, String)> {
    // First check the bookmark exists and belongs to user
    let existing = sqlx::query_as::<_, Bookmark>(
        "SELECT * FROM bookmarks WHERE id = ? AND user_id = ?"
    )
    .bind(&id)
    .bind(&auth_user.0.id)
    .fetch_optional(&state.pool)
    .await
    .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;

    if existing.is_none() {
        return Err((StatusCode::NOT_FOUND, "Bookmark not found".to_string()));
    }

    let existing = existing.unwrap();

    let bookmark = sqlx::query_as::<_, Bookmark>(
        r#"
        UPDATE bookmarks SET
            url = ?,
            title = ?,
            group_id = ?,
            favicon = ?,
            description = ?,
            position = ?,
            is_tab = ?,
            updated_at = CURRENT_TIMESTAMP
        WHERE id = ? AND user_id = ?
        RETURNING *
        "#,
    )
    .bind(req.url.unwrap_or(existing.url))
    .bind(req.title.unwrap_or(existing.title))
    .bind(req.group_id.or(existing.group_id))
    .bind(req.favicon.or(existing.favicon))
    .bind(req.description.or(existing.description))
    .bind(req.position.unwrap_or(existing.position))
    .bind(req.is_tab.unwrap_or(existing.is_tab))
    .bind(&id)
    .bind(&auth_user.0.id)
    .fetch_one(&state.pool)
    .await
    .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;

    Ok(Json(bookmark.into()))
}

pub async fn delete_bookmark(
    State(state): State<AppState>,
    Extension(auth_user): Extension<AuthUser>,
    Path(id): Path<String>,
) -> Result<StatusCode, (StatusCode, String)> {
    let result = sqlx::query(
        "DELETE FROM bookmarks WHERE id = ? AND user_id = ?"
    )
    .bind(&id)
    .bind(&auth_user.0.id)
    .execute(&state.pool)
    .await
    .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;

    if result.rows_affected() == 0 {
        return Err((StatusCode::NOT_FOUND, "Bookmark not found".to_string()));
    }

    Ok(StatusCode::NO_CONTENT)
}

pub async fn bulk_create_bookmarks(
    State(state): State<AppState>,
    Extension(auth_user): Extension<AuthUser>,
    Json(req): Json<BulkCreateBookmarks>,
) -> Result<Json<Vec<BookmarkResponse>>, (StatusCode, String)> {
    let mut bookmarks = Vec::new();
    let now = Utc::now();

    for (i, item) in req.bookmarks.into_iter().enumerate() {
        let id = Uuid::new_v4().to_string();

        let bookmark = sqlx::query_as::<_, Bookmark>(
            r#"
            INSERT INTO bookmarks (id, user_id, group_id, url, title, favicon, description, position, is_tab, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            RETURNING *
            "#,
        )
        .bind(&id)
        .bind(&auth_user.0.id)
        .bind(&item.group_id)
        .bind(&item.url)
        .bind(&item.title)
        .bind(&item.favicon)
        .bind(&item.description)
        .bind(i as i32)
        .bind(item.is_tab.unwrap_or(false))
        .bind(now)
        .bind(now)
        .fetch_one(&state.pool)
        .await
        .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;

        bookmarks.push(bookmark.into());
    }

    Ok(Json(bookmarks))
}
