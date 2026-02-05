import { create } from 'zustand';
import type { Bookmark, GroupTreeNode, Group } from '../types';
import { bookmarksApi, groupsApi } from '../api';

interface BookmarkState {
  bookmarks: Bookmark[];
  groups: GroupTreeNode[];
  flatGroups: Group[];
  selectedGroupId: string | null;
  searchQuery: string;
  isLoading: boolean;
  viewMode: 'grid' | 'list';

  fetchBookmarks: (groupId?: string | null) => Promise<void>;
  fetchGroups: () => Promise<void>;
  setSelectedGroup: (groupId: string | null) => void;
  setSearchQuery: (query: string) => void;
  setViewMode: (mode: 'grid' | 'list') => void;

  createBookmark: (data: { url: string; title: string; group_id?: string | null; favicon?: string | null }) => Promise<Bookmark>;
  updateBookmark: (id: string, data: Partial<Bookmark>) => Promise<void>;
  deleteBookmark: (id: string) => Promise<void>;

  createGroup: (data: { name: string; parent_id?: string | null; icon?: string | null; color?: string | null }) => Promise<Group>;
  updateGroup: (id: string, data: Partial<Group>) => Promise<void>;
  deleteGroup: (id: string) => Promise<void>;
}

export const useBookmarkStore = create<BookmarkState>((set, get) => ({
  bookmarks: [],
  groups: [],
  flatGroups: [],
  selectedGroupId: null,
  searchQuery: '',
  isLoading: false,
  viewMode: 'grid',

  fetchBookmarks: async (groupId) => {
    set({ isLoading: true });
    try {
      const { searchQuery } = get();
      const bookmarks = await bookmarksApi.list({
        group_id: groupId,
        search: searchQuery || undefined,
      });
      set({ bookmarks, isLoading: false });
    } catch (error) {
      console.error('Failed to fetch bookmarks:', error);
      set({ isLoading: false });
    }
  },

  fetchGroups: async () => {
    try {
      const [groups, flatGroups] = await Promise.all([
        groupsApi.list(),
        groupsApi.listFlat(),
      ]);
      set({ groups, flatGroups });
    } catch (error) {
      console.error('Failed to fetch groups:', error);
    }
  },

  setSelectedGroup: (groupId) => {
    set({ selectedGroupId: groupId });
    get().fetchBookmarks(groupId);
  },

  setSearchQuery: (query) => {
    set({ searchQuery: query });
    get().fetchBookmarks(get().selectedGroupId);
  },

  setViewMode: (mode) => {
    set({ viewMode: mode });
  },

  createBookmark: async (data) => {
    const bookmark = await bookmarksApi.create(data);
    set((state) => ({ bookmarks: [...state.bookmarks, bookmark] }));
    return bookmark;
  },

  updateBookmark: async (id, data) => {
    const bookmark = await bookmarksApi.update(id, data);
    set((state) => ({
      bookmarks: state.bookmarks.map((b) => (b.id === id ? bookmark : b)),
    }));
  },

  deleteBookmark: async (id) => {
    await bookmarksApi.delete(id);
    set((state) => ({
      bookmarks: state.bookmarks.filter((b) => b.id !== id),
    }));
  },

  createGroup: async (data) => {
    const group = await groupsApi.create(data);
    await get().fetchGroups();
    return group;
  },

  updateGroup: async (id, data) => {
    await groupsApi.update(id, data);
    await get().fetchGroups();
  },

  deleteGroup: async (id) => {
    await groupsApi.delete(id);
    await get().fetchGroups();
    if (get().selectedGroupId === id) {
      get().setSelectedGroup(null);
    }
  },
}));
