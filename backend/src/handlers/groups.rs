use axum::{
    extract::{Extension, Path, State},
    http::StatusCode,
    Json,
};
use chrono::Utc;
use uuid::Uuid;

use crate::auth::AuthUser;
use crate::handlers::AppState;
use crate::models::{CreateGroup, Group, GroupResponse, GroupTreeNode, ReorderGroups, UpdateGroup};

pub async fn list_groups(
    State(state): State<AppState>,
    Extension(auth_user): Extension<AuthUser>,
) -> Result<Json<Vec<GroupTreeNode>>, (StatusCode, String)> {
    let groups = sqlx::query_as::<_, Group>(
        "SELECT * FROM groups WHERE user_id = ? ORDER BY position ASC"
    )
    .bind(&auth_user.0.id)
    .fetch_all(&state.pool)
    .await
    .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;

    // Build tree structure
    let tree = build_group_tree(&groups);
    Ok(Json(tree))
}

fn build_group_tree(groups: &[Group]) -> Vec<GroupTreeNode> {
    let mut roots: Vec<GroupTreeNode> = Vec::new();

    // First, find root groups (parent_id is None)
    for group in groups.iter().filter(|g| g.parent_id.is_none()) {
        let node = build_tree_node(group, groups);
        roots.push(node);
    }

    roots
}

fn build_tree_node(group: &Group, all_groups: &[Group]) -> GroupTreeNode {
    let children: Vec<GroupTreeNode> = all_groups
        .iter()
        .filter(|g| g.parent_id.as_ref() == Some(&group.id))
        .map(|g| build_tree_node(g, all_groups))
        .collect();

    GroupTreeNode {
        group: group.clone().into(),
        children,
    }
}

pub async fn list_groups_flat(
    State(state): State<AppState>,
    Extension(auth_user): Extension<AuthUser>,
) -> Result<Json<Vec<GroupResponse>>, (StatusCode, String)> {
    let groups = sqlx::query_as::<_, Group>(
        "SELECT * FROM groups WHERE user_id = ? ORDER BY position ASC"
    )
    .bind(&auth_user.0.id)
    .fetch_all(&state.pool)
    .await
    .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;

    Ok(Json(groups.into_iter().map(|g| g.into()).collect()))
}

pub async fn create_group(
    State(state): State<AppState>,
    Extension(auth_user): Extension<AuthUser>,
    Json(req): Json<CreateGroup>,
) -> Result<Json<GroupResponse>, (StatusCode, String)> {
    let id = Uuid::new_v4().to_string();
    let now = Utc::now();

    // Get the next position
    let max_position: Option<i32> = sqlx::query_scalar(
        "SELECT MAX(position) FROM groups WHERE user_id = ? AND parent_id IS ?"
    )
    .bind(&auth_user.0.id)
    .bind(&req.parent_id)
    .fetch_one(&state.pool)
    .await
    .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;

    let position = max_position.unwrap_or(0) + 1;

    let group = sqlx::query_as::<_, Group>(
        r#"
        INSERT INTO groups (id, user_id, parent_id, name, icon, color, position, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        RETURNING *
        "#,
    )
    .bind(&id)
    .bind(&auth_user.0.id)
    .bind(&req.parent_id)
    .bind(&req.name)
    .bind(&req.icon)
    .bind(&req.color)
    .bind(position)
    .bind(now)
    .bind(now)
    .fetch_one(&state.pool)
    .await
    .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;

    Ok(Json(group.into()))
}

pub async fn get_group(
    State(state): State<AppState>,
    Extension(auth_user): Extension<AuthUser>,
    Path(id): Path<String>,
) -> Result<Json<GroupResponse>, (StatusCode, String)> {
    let group = sqlx::query_as::<_, Group>(
        "SELECT * FROM groups WHERE id = ? AND user_id = ?"
    )
    .bind(&id)
    .bind(&auth_user.0.id)
    .fetch_optional(&state.pool)
    .await
    .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;

    match group {
        Some(g) => Ok(Json(g.into())),
        None => Err((StatusCode::NOT_FOUND, "Group not found".to_string())),
    }
}

pub async fn update_group(
    State(state): State<AppState>,
    Extension(auth_user): Extension<AuthUser>,
    Path(id): Path<String>,
    Json(req): Json<UpdateGroup>,
) -> Result<Json<GroupResponse>, (StatusCode, String)> {
    let existing = sqlx::query_as::<_, Group>(
        "SELECT * FROM groups WHERE id = ? AND user_id = ?"
    )
    .bind(&id)
    .bind(&auth_user.0.id)
    .fetch_optional(&state.pool)
    .await
    .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;

    if existing.is_none() {
        return Err((StatusCode::NOT_FOUND, "Group not found".to_string()));
    }

    let existing = existing.unwrap();

    let group = sqlx::query_as::<_, Group>(
        r#"
        UPDATE groups SET
            name = ?,
            parent_id = ?,
            icon = ?,
            color = ?,
            position = ?,
            updated_at = CURRENT_TIMESTAMP
        WHERE id = ? AND user_id = ?
        RETURNING *
        "#,
    )
    .bind(req.name.unwrap_or(existing.name))
    .bind(req.parent_id.or(existing.parent_id))
    .bind(req.icon.or(existing.icon))
    .bind(req.color.or(existing.color))
    .bind(req.position.unwrap_or(existing.position))
    .bind(&id)
    .bind(&auth_user.0.id)
    .fetch_one(&state.pool)
    .await
    .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;

    Ok(Json(group.into()))
}

pub async fn delete_group(
    State(state): State<AppState>,
    Extension(auth_user): Extension<AuthUser>,
    Path(id): Path<String>,
) -> Result<StatusCode, (StatusCode, String)> {
    // Move children to parent of deleted group
    let group = sqlx::query_as::<_, Group>(
        "SELECT * FROM groups WHERE id = ? AND user_id = ?"
    )
    .bind(&id)
    .bind(&auth_user.0.id)
    .fetch_optional(&state.pool)
    .await
    .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;

    if group.is_none() {
        return Err((StatusCode::NOT_FOUND, "Group not found".to_string()));
    }

    let group = group.unwrap();

    // Move child groups to parent
    sqlx::query(
        "UPDATE groups SET parent_id = ? WHERE parent_id = ? AND user_id = ?"
    )
    .bind(&group.parent_id)
    .bind(&id)
    .bind(&auth_user.0.id)
    .execute(&state.pool)
    .await
    .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;

    // Move bookmarks to ungrouped (null group_id)
    sqlx::query(
        "UPDATE bookmarks SET group_id = NULL WHERE group_id = ? AND user_id = ?"
    )
    .bind(&id)
    .bind(&auth_user.0.id)
    .execute(&state.pool)
    .await
    .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;

    // Delete the group
    sqlx::query("DELETE FROM groups WHERE id = ? AND user_id = ?")
        .bind(&id)
        .bind(&auth_user.0.id)
        .execute(&state.pool)
        .await
        .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;

    Ok(StatusCode::NO_CONTENT)
}

pub async fn reorder_groups(
    State(state): State<AppState>,
    Extension(auth_user): Extension<AuthUser>,
    Json(req): Json<ReorderGroups>,
) -> Result<StatusCode, (StatusCode, String)> {
    for (position, group_id) in req.group_ids.iter().enumerate() {
        sqlx::query(
            "UPDATE groups SET position = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND user_id = ?"
        )
        .bind(position as i32)
        .bind(group_id)
        .bind(&auth_user.0.id)
        .execute(&state.pool)
        .await
        .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;
    }

    Ok(StatusCode::OK)
}
