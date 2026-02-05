use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};
use sqlx::FromRow;

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct Bookmark {
    pub id: String,
    pub user_id: String,
    pub group_id: Option<String>,
    pub url: String,
    pub title: String,
    pub favicon: Option<String>,
    pub description: Option<String>,
    pub position: i32,
    pub is_tab: bool,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[derive(Debug, Deserialize)]
pub struct CreateBookmark {
    pub url: String,
    pub title: String,
    pub group_id: Option<String>,
    pub favicon: Option<String>,
    pub description: Option<String>,
    pub is_tab: Option<bool>,
}

#[derive(Debug, Deserialize)]
pub struct UpdateBookmark {
    pub url: Option<String>,
    pub title: Option<String>,
    pub group_id: Option<String>,
    pub favicon: Option<String>,
    pub description: Option<String>,
    pub position: Option<i32>,
    pub is_tab: Option<bool>,
}

#[derive(Debug, Deserialize)]
pub struct BookmarkQuery {
    pub group_id: Option<String>,
    pub is_tab: Option<bool>,
    pub search: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct BulkCreateBookmarks {
    pub bookmarks: Vec<CreateBookmark>,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct BookmarkResponse {
    pub id: String,
    pub group_id: Option<String>,
    pub url: String,
    pub title: String,
    pub favicon: Option<String>,
    pub description: Option<String>,
    pub position: i32,
    pub is_tab: bool,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

impl From<Bookmark> for BookmarkResponse {
    fn from(b: Bookmark) -> Self {
        Self {
            id: b.id,
            group_id: b.group_id,
            url: b.url,
            title: b.title,
            favicon: b.favicon,
            description: b.description,
            position: b.position,
            is_tab: b.is_tab,
            created_at: b.created_at,
            updated_at: b.updated_at,
        }
    }
}
