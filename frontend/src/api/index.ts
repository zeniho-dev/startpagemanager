import { api } from './client';
import type {
  User,
  GroupTreeNode,
  Group,
  Bookmark,
  ApiToken,
  CreateBookmarkInput,
  UpdateBookmarkInput,
  CreateGroupInput,
  UpdateGroupInput,
  ImportData,
  ImportResult,
} from '../types';

export const authApi = {
  me: () => api.get<User>('/auth/me'),
  logout: () => api.post<void>('/auth/logout'),
  getTokens: () => api.get<ApiToken[]>('/auth/tokens'),
  createToken: (name?: string) =>
    api.post<{ token: string; id: string }>('/auth/tokens', { name }),
  deleteToken: (id: string) => api.delete<void>(`/auth/tokens/${id}`),
};

export const bookmarksApi = {
  list: (params?: { group_id?: string | null; is_tab?: boolean; search?: string }) => {
    const searchParams = new URLSearchParams();
    if (params?.group_id !== undefined) {
      searchParams.set('group_id', params.group_id ?? 'null');
    }
    if (params?.is_tab !== undefined) {
      searchParams.set('is_tab', String(params.is_tab));
    }
    if (params?.search) {
      searchParams.set('search', params.search);
    }
    const query = searchParams.toString();
    return api.get<Bookmark[]>(`/api/bookmarks${query ? `?${query}` : ''}`);
  },
  get: (id: string) => api.get<Bookmark>(`/api/bookmarks/${id}`),
  create: (data: CreateBookmarkInput) => api.post<Bookmark>('/api/bookmarks', data),
  update: (id: string, data: UpdateBookmarkInput) =>
    api.patch<Bookmark>(`/api/bookmarks/${id}`, data),
  delete: (id: string) => api.delete<void>(`/api/bookmarks/${id}`),
  bulkCreate: (bookmarks: CreateBookmarkInput[]) =>
    api.post<Bookmark[]>('/api/bookmarks/bulk', { bookmarks }),
};

export const groupsApi = {
  list: () => api.get<GroupTreeNode[]>('/api/groups'),
  listFlat: () => api.get<Group[]>('/api/groups/flat'),
  get: (id: string) => api.get<Group>(`/api/groups/${id}`),
  create: (data: CreateGroupInput) => api.post<Group>('/api/groups', data),
  update: (id: string, data: UpdateGroupInput) =>
    api.patch<Group>(`/api/groups/${id}`, data),
  delete: (id: string) => api.delete<void>(`/api/groups/${id}`),
  reorder: (groupIds: string[]) =>
    api.post<void>('/api/groups/reorder', { group_ids: groupIds }),
};

export const importExportApi = {
  exportJson: async () => {
    const response = await fetch('/api/export?format=json', {
      headers: {
        Authorization: `Bearer ${localStorage.getItem('token')}`,
      },
    });
    return response.json();
  },
  exportHtml: async () => {
    const response = await fetch('/api/export?format=html', {
      headers: {
        Authorization: `Bearer ${localStorage.getItem('token')}`,
      },
    });
    return response.text();
  },
  import: (data: ImportData) => api.post<ImportResult>('/api/import', data),
};
