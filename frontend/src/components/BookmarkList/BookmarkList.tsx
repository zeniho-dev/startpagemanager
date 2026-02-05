import { useState } from 'react';
import { useBookmarkStore } from '../../stores/bookmarkStore';
import { BookmarkCard } from '../BookmarkCard';
import type { Bookmark } from '../../types';
import {
  Search,
  Plus,
  Grid,
  List,
  X,
  Loader2,
} from 'lucide-react';

export function BookmarkList() {
  const {
    bookmarks,
    flatGroups,
    selectedGroupId,
    searchQuery,
    setSearchQuery,
    viewMode,
    setViewMode,
    createBookmark,
    updateBookmark,
    isLoading,
  } = useBookmarkStore();

  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isMoveModalOpen, setIsMoveModalOpen] = useState(false);
  const [selectedBookmark, setSelectedBookmark] = useState<Bookmark | null>(null);

  const [newUrl, setNewUrl] = useState('');
  const [newTitle, setNewTitle] = useState('');
  const [newDescription, setNewDescription] = useState('');

  const handleAddBookmark = async () => {
    if (!newUrl.trim() || !newTitle.trim()) return;
    await createBookmark({
      url: newUrl.trim(),
      title: newTitle.trim(),
      group_id: selectedGroupId,
    });
    setNewUrl('');
    setNewTitle('');
    setNewDescription('');
    setIsAddModalOpen(false);
  };

  const handleEditBookmark = async () => {
    if (!selectedBookmark || !newUrl.trim() || !newTitle.trim()) return;
    await updateBookmark(selectedBookmark.id, {
      url: newUrl.trim(),
      title: newTitle.trim(),
      description: newDescription.trim() || undefined,
    });
    setSelectedBookmark(null);
    setNewUrl('');
    setNewTitle('');
    setNewDescription('');
    setIsEditModalOpen(false);
  };

  const handleMoveBookmark = async (groupId: string | null) => {
    if (!selectedBookmark) return;
    await updateBookmark(selectedBookmark.id, { group_id: groupId });
    setSelectedBookmark(null);
    setIsMoveModalOpen(false);
  };

  const openEditModal = (bookmark: Bookmark) => {
    setSelectedBookmark(bookmark);
    setNewUrl(bookmark.url);
    setNewTitle(bookmark.title);
    setNewDescription(bookmark.description || '');
    setIsEditModalOpen(true);
  };

  const openMoveModal = (bookmark: Bookmark) => {
    setSelectedBookmark(bookmark);
    setIsMoveModalOpen(true);
  };

  const selectedGroup = flatGroups.find((g) => g.id === selectedGroupId);

  return (
    <div>
      {/* Header */}
      <div className="mb-6">
        <h2 className="text-2xl font-bold text-gray-900">
          {selectedGroup?.name || 'All Bookmarks'}
        </h2>
        <p className="text-sm text-gray-500 mt-1">
          {bookmarks.length} bookmark{bookmarks.length !== 1 ? 's' : ''}
        </p>
      </div>

      {/* Toolbar */}
      <div className="flex items-center gap-4 mb-6">
        <div className="flex-1 relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search bookmarks..."
            className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        <div className="flex items-center gap-2 border border-gray-300 rounded-lg p-1">
          <button
            onClick={() => setViewMode('grid')}
            className={`p-1.5 rounded ${viewMode === 'grid' ? 'bg-gray-200' : 'hover:bg-gray-100'}`}
          >
            <Grid className="w-5 h-5" />
          </button>
          <button
            onClick={() => setViewMode('list')}
            className={`p-1.5 rounded ${viewMode === 'list' ? 'bg-gray-200' : 'hover:bg-gray-100'}`}
          >
            <List className="w-5 h-5" />
          </button>
        </div>

        <button
          onClick={() => setIsAddModalOpen(true)}
          className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
        >
          <Plus className="w-5 h-5" />
          Add Bookmark
        </button>
      </div>

      {/* Loading */}
      {isLoading && (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
        </div>
      )}

      {/* Empty state */}
      {!isLoading && bookmarks.length === 0 && (
        <div className="text-center py-12">
          <div className="w-16 h-16 mx-auto mb-4 bg-gray-100 rounded-full flex items-center justify-center">
            <Search className="w-8 h-8 text-gray-400" />
          </div>
          <h3 className="text-lg font-medium text-gray-900">No bookmarks found</h3>
          <p className="text-gray-500 mt-1">
            {searchQuery
              ? 'Try a different search term'
              : 'Add your first bookmark to get started'}
          </p>
        </div>
      )}

      {/* Bookmarks grid/list */}
      {!isLoading && bookmarks.length > 0 && (
        <div
          className={
            viewMode === 'grid'
              ? 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4'
              : 'flex flex-col gap-2'
          }
        >
          {bookmarks.map((bookmark) => (
            <BookmarkCard
              key={bookmark.id}
              bookmark={bookmark}
              viewMode={viewMode}
              onEdit={openEditModal}
              onMove={openMoveModal}
            />
          ))}
        </div>
      )}

      {/* Add Modal */}
      {isAddModalOpen && (
        <Modal onClose={() => setIsAddModalOpen(false)} title="Add Bookmark">
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">URL</label>
              <input
                type="url"
                value={newUrl}
                onChange={(e) => setNewUrl(e.target.value)}
                placeholder="https://example.com"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                autoFocus
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Title</label>
              <input
                type="text"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="Bookmark title"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div className="flex justify-end gap-2 pt-4">
              <button
                onClick={() => setIsAddModalOpen(false)}
                className="px-4 py-2 text-gray-700 hover:bg-gray-100 rounded-lg"
              >
                Cancel
              </button>
              <button
                onClick={handleAddBookmark}
                disabled={!newUrl.trim() || !newTitle.trim()}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
              >
                Add
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* Edit Modal */}
      {isEditModalOpen && selectedBookmark && (
        <Modal onClose={() => setIsEditModalOpen(false)} title="Edit Bookmark">
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">URL</label>
              <input
                type="url"
                value={newUrl}
                onChange={(e) => setNewUrl(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Title</label>
              <input
                type="text"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Description (optional)
              </label>
              <textarea
                value={newDescription}
                onChange={(e) => setNewDescription(e.target.value)}
                rows={3}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div className="flex justify-end gap-2 pt-4">
              <button
                onClick={() => setIsEditModalOpen(false)}
                className="px-4 py-2 text-gray-700 hover:bg-gray-100 rounded-lg"
              >
                Cancel
              </button>
              <button
                onClick={handleEditBookmark}
                disabled={!newUrl.trim() || !newTitle.trim()}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
              >
                Save
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* Move Modal */}
      {isMoveModalOpen && selectedBookmark && (
        <Modal onClose={() => setIsMoveModalOpen(false)} title="Move to Group">
          <div className="space-y-2">
            <button
              onClick={() => handleMoveBookmark(null)}
              className={`w-full text-left px-3 py-2 rounded-lg hover:bg-gray-100 ${
                selectedBookmark.group_id === null ? 'bg-blue-50 text-blue-700' : ''
              }`}
            >
              Ungrouped
            </button>
            {flatGroups.map((group) => (
              <button
                key={group.id}
                onClick={() => handleMoveBookmark(group.id)}
                className={`w-full text-left px-3 py-2 rounded-lg hover:bg-gray-100 ${
                  selectedBookmark.group_id === group.id ? 'bg-blue-50 text-blue-700' : ''
                }`}
              >
                {group.name}
              </button>
            ))}
          </div>
        </Modal>
      )}
    </div>
  );
}

function Modal({
  children,
  title,
  onClose,
}: {
  children: React.ReactNode;
  title: string;
  onClose: () => void;
}) {
  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-white rounded-xl shadow-xl max-w-md w-full mx-4">
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200">
          <h3 className="text-lg font-semibold">{title}</h3>
          <button onClick={onClose} className="p-1 hover:bg-gray-100 rounded">
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="p-6">{children}</div>
      </div>
    </div>
  );
}
