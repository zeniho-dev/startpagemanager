export interface User {
  id: string;
  email: string;
  name: string | null;
  avatar_url: string | null;
}

export interface Group {
  id: string;
  parent_id: string | null;
  name: string;
  icon: string | null;
  color: string | null;
  position: number;
  created_at: string;
  updated_at: string;
}

export interface GroupTreeNode extends Group {
  children: GroupTreeNode[];
}

export interface Bookmark {
  id: string;
  group_id: string | null;
  url: string;
  title: string;
  favicon: string | null;
  description: string | null;
  position: number;
  is_tab: boolean;
  created_at: string;
  updated_at: string;
}

export interface ApiToken {
  id: string;
  name: string | null;
  created_at: string;
  last_used_at: string | null;
}

export interface CreateBookmarkInput {
  url: string;
  title: string;
  group_id?: string | null;
  favicon?: string | null;
  description?: string | null;
  is_tab?: boolean;
}

export interface UpdateBookmarkInput {
  url?: string;
  title?: string;
  group_id?: string | null;
  favicon?: string | null;
  description?: string | null;
  position?: number;
  is_tab?: boolean;
}

export interface CreateGroupInput {
  name: string;
  parent_id?: string | null;
  icon?: string | null;
  color?: string | null;
}

export interface UpdateGroupInput {
  name?: string;
  parent_id?: string | null;
  icon?: string | null;
  color?: string | null;
  position?: number;
}

export interface ImportData {
  groups?: Array<{
    name: string;
    parent_name?: string;
    icon?: string;
    color?: string;
  }>;
  bookmarks: Array<{
    url: string;
    title: string;
    group_name?: string;
    favicon?: string;
    description?: string;
  }>;
}

export interface ImportResult {
  groups_created: number;
  bookmarks_created: number;
}
