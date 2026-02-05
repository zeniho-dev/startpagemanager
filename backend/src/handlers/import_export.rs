use axum::{
    extract::{Extension, Query, State},
    http::{header, StatusCode},
    response::IntoResponse,
    Json,
};
use chrono::Utc;
use serde::{Deserialize, Serialize};
use uuid::Uuid;

use crate::auth::AuthUser;
use crate::handlers::AppState;
use crate::models::{Bookmark, BookmarkResponse, Group, GroupResponse};

#[derive(Debug, Deserialize)]
pub struct ExportQuery {
    pub format: Option<String>, // "json" or "html"
}

#[derive(Debug, Serialize, Deserialize)]
pub struct ExportData {
    pub groups: Vec<GroupResponse>,
    pub bookmarks: Vec<BookmarkResponse>,
}

#[derive(Debug, Deserialize)]
pub struct ImportData {
    pub groups: Option<Vec<ImportGroup>>,
    pub bookmarks: Vec<ImportBookmark>,
}

#[derive(Debug, Deserialize)]
pub struct ImportGroup {
    pub name: String,
    pub parent_name: Option<String>,
    pub icon: Option<String>,
    pub color: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct ImportBookmark {
    pub url: String,
    pub title: String,
    pub group_name: Option<String>,
    pub favicon: Option<String>,
    pub description: Option<String>,
}

#[derive(Debug, Serialize)]
pub struct ImportResult {
    pub groups_created: usize,
    pub bookmarks_created: usize,
}

pub async fn export_bookmarks(
    State(state): State<AppState>,
    Extension(auth_user): Extension<AuthUser>,
    Query(query): Query<ExportQuery>,
) -> Result<impl IntoResponse, (StatusCode, String)> {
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

    let format = query.format.unwrap_or_else(|| "json".to_string());

    if format == "html" {
        let html = generate_html_export(&groups, &bookmarks);
        Ok((
            [
                (header::CONTENT_TYPE, "text/html"),
                (header::CONTENT_DISPOSITION, "attachment; filename=\"bookmarks.html\""),
            ],
            html,
        ).into_response())
    } else {
        let data = ExportData {
            groups: groups.into_iter().map(|g| g.into()).collect(),
            bookmarks: bookmarks.into_iter().map(|b| b.into()).collect(),
        };
        Ok((
            [
                (header::CONTENT_TYPE, "application/json"),
                (header::CONTENT_DISPOSITION, "attachment; filename=\"bookmarks.json\""),
            ],
            serde_json::to_string_pretty(&data).unwrap(),
        ).into_response())
    }
}

fn generate_html_export(groups: &[Group], bookmarks: &[Bookmark]) -> String {
    let mut html = String::from(
        r#"<!DOCTYPE NETSCAPE-Bookmark-file-1>
<!-- This is an automatically generated file.
     It will be read and overwritten.
     DO NOT EDIT! -->
<META HTTP-EQUIV="Content-Type" CONTENT="text/html; charset=UTF-8">
<TITLE>Bookmarks</TITLE>
<H1>Bookmarks</H1>
<DL><p>
"#
    );

    // Export ungrouped bookmarks first
    for bookmark in bookmarks.iter().filter(|b| b.group_id.is_none()) {
        html.push_str(&format!(
            "    <DT><A HREF=\"{}\">{}</A>\n",
            html_escape(&bookmark.url),
            html_escape(&bookmark.title)
        ));
    }

    // Export groups with their bookmarks
    for group in groups.iter().filter(|g| g.parent_id.is_none()) {
        html.push_str(&generate_group_html(group, groups, bookmarks, 1));
    }

    html.push_str("</DL><p>\n");
    html
}

fn generate_group_html(group: &Group, all_groups: &[Group], bookmarks: &[Bookmark], depth: usize) -> String {
    let indent = "    ".repeat(depth);
    let mut html = format!(
        "{}<DT><H3>{}</H3>\n{}<DL><p>\n",
        indent,
        html_escape(&group.name),
        indent
    );

    // Add bookmarks in this group
    for bookmark in bookmarks.iter().filter(|b| b.group_id.as_ref() == Some(&group.id)) {
        html.push_str(&format!(
            "{}    <DT><A HREF=\"{}\">{}</A>\n",
            indent,
            html_escape(&bookmark.url),
            html_escape(&bookmark.title)
        ));
    }

    // Add child groups
    for child in all_groups.iter().filter(|g| g.parent_id.as_ref() == Some(&group.id)) {
        html.push_str(&generate_group_html(child, all_groups, bookmarks, depth + 1));
    }

    html.push_str(&format!("{}</DL><p>\n", indent));
    html
}

fn html_escape(s: &str) -> String {
    s.replace('&', "&amp;")
        .replace('<', "&lt;")
        .replace('>', "&gt;")
        .replace('"', "&quot;")
}

pub async fn import_bookmarks(
    State(state): State<AppState>,
    Extension(auth_user): Extension<AuthUser>,
    Json(data): Json<ImportData>,
) -> Result<Json<ImportResult>, (StatusCode, String)> {
    let mut groups_created = 0;
    let mut bookmarks_created = 0;
    let now = Utc::now();

    // Create a map of group names to IDs
    let mut group_map: std::collections::HashMap<String, String> = std::collections::HashMap::new();

    // Import groups if provided
    if let Some(groups) = data.groups {
        for (i, group) in groups.into_iter().enumerate() {
            let id = Uuid::new_v4().to_string();
            let parent_id = group.parent_name.and_then(|name| group_map.get(&name).cloned());

            sqlx::query(
                r#"
                INSERT INTO groups (id, user_id, parent_id, name, icon, color, position, created_at, updated_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                "#,
            )
            .bind(&id)
            .bind(&auth_user.0.id)
            .bind(&parent_id)
            .bind(&group.name)
            .bind(&group.icon)
            .bind(&group.color)
            .bind(i as i32)
            .bind(now)
            .bind(now)
            .execute(&state.pool)
            .await
            .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;

            group_map.insert(group.name, id);
            groups_created += 1;
        }
    }

    // Import bookmarks
    for (i, bookmark) in data.bookmarks.into_iter().enumerate() {
        let id = Uuid::new_v4().to_string();
        let group_id = bookmark.group_name.and_then(|name| group_map.get(&name).cloned());

        sqlx::query(
            r#"
            INSERT INTO bookmarks (id, user_id, group_id, url, title, favicon, description, position, is_tab, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, FALSE, ?, ?)
            "#,
        )
        .bind(&id)
        .bind(&auth_user.0.id)
        .bind(&group_id)
        .bind(&bookmark.url)
        .bind(&bookmark.title)
        .bind(&bookmark.favicon)
        .bind(&bookmark.description)
        .bind(i as i32)
        .bind(now)
        .bind(now)
        .execute(&state.pool)
        .await
        .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;

        bookmarks_created += 1;
    }

    Ok(Json(ImportResult {
        groups_created,
        bookmarks_created,
    }))
}
