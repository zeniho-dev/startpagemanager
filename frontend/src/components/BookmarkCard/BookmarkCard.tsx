import { useState } from 'react';
import type { Bookmark } from '../../types';
import { ExternalLink, MoreHorizontal, Pencil, Trash2, FolderInput } from 'lucide-react';
import { useBookmarkStore } from '../../stores/bookmarkStore';

interface BookmarkCardProps {
  bookmark: Bookmark;
  viewMode: 'grid' | 'list';
  onEdit: (bookmark: Bookmark) => void;
  onMove: (bookmark: Bookmark) => void;
}

export function BookmarkCard({ bookmark, viewMode, onEdit, onMove }: BookmarkCardProps) {
  const { deleteBookmark } = useBookmarkStore();
  const [menuOpen, setMenuOpen] = useState(false);

  const handleDelete = async () => {
    if (confirm('Delete this bookmark?')) {
      await deleteBookmark(bookmark.id);
    }
    setMenuOpen(false);
  };

  const getFaviconUrl = (url: string, favicon: string | null) => {
    if (favicon) return favicon;
    try {
      const hostname = new URL(url).hostname;
      return `https://www.google.com/s2/favicons?domain=${hostname}&sz=32`;
    } catch {
      return null;
    }
  };

  const faviconUrl = getFaviconUrl(bookmark.url, bookmark.favicon);

  if (viewMode === 'list') {
    return (
      <div className="flex items-center gap-3 p-3 bg-white border border-gray-200 rounded-lg hover:shadow-md transition-shadow group">
        <div className="flex-shrink-0 w-8 h-8 flex items-center justify-center">
          {faviconUrl ? (
            <img
              src={faviconUrl}
              alt=""
              className="w-5 h-5"
              onError={(e) => {
                (e.target as HTMLImageElement).style.display = 'none';
              }}
            />
          ) : (
            <div className="w-5 h-5 bg-gray-200 rounded" />
          )}
        </div>

        <div className="flex-1 min-w-0">
          <a
            href={bookmark.url}
            target="_blank"
            rel="noopener noreferrer"
            className="text-sm font-medium text-gray-900 hover:text-blue-600 truncate block"
          >
            {bookmark.title}
          </a>
          <p className="text-xs text-gray-500 truncate">{bookmark.url}</p>
        </div>

        <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100">
          <a
            href={bookmark.url}
            target="_blank"
            rel="noopener noreferrer"
            className="p-1.5 hover:bg-gray-100 rounded"
          >
            <ExternalLink className="w-4 h-4 text-gray-500" />
          </a>
          <div className="relative">
            <button
              onClick={() => setMenuOpen(!menuOpen)}
              className="p-1.5 hover:bg-gray-100 rounded"
            >
              <MoreHorizontal className="w-4 h-4 text-gray-500" />
            </button>
            {menuOpen && (
              <div className="absolute right-0 top-full mt-1 bg-white border border-gray-200 rounded-lg shadow-lg py-1 z-10 min-w-[120px]">
                <button
                  onClick={() => {
                    onEdit(bookmark);
                    setMenuOpen(false);
                  }}
                  className="w-full px-3 py-1.5 text-left text-sm hover:bg-gray-100 flex items-center gap-2"
                >
                  <Pencil className="w-4 h-4" /> Edit
                </button>
                <button
                  onClick={() => {
                    onMove(bookmark);
                    setMenuOpen(false);
                  }}
                  className="w-full px-3 py-1.5 text-left text-sm hover:bg-gray-100 flex items-center gap-2"
                >
                  <FolderInput className="w-4 h-4" /> Move
                </button>
                <button
                  onClick={handleDelete}
                  className="w-full px-3 py-1.5 text-left text-sm hover:bg-gray-100 text-red-600 flex items-center gap-2"
                >
                  <Trash2 className="w-4 h-4" /> Delete
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white border border-gray-200 rounded-lg hover:shadow-md transition-shadow group overflow-hidden">
      <div className="p-4">
        <div className="flex items-start gap-3">
          <div className="flex-shrink-0 w-10 h-10 flex items-center justify-center bg-gray-100 rounded-lg">
            {faviconUrl ? (
              <img
                src={faviconUrl}
                alt=""
                className="w-6 h-6"
                onError={(e) => {
                  (e.target as HTMLImageElement).style.display = 'none';
                }}
              />
            ) : (
              <div className="w-6 h-6 bg-gray-200 rounded" />
            )}
          </div>

          <div className="flex-1 min-w-0">
            <a
              href={bookmark.url}
              target="_blank"
              rel="noopener noreferrer"
              className="text-sm font-medium text-gray-900 hover:text-blue-600 line-clamp-2"
            >
              {bookmark.title}
            </a>
            <p className="text-xs text-gray-500 truncate mt-1">{bookmark.url}</p>
            {bookmark.description && (
              <p className="text-xs text-gray-600 mt-2 line-clamp-2">{bookmark.description}</p>
            )}
          </div>
        </div>
      </div>

      <div className="px-4 py-2 bg-gray-50 border-t border-gray-100 flex items-center justify-between">
        <span className="text-xs text-gray-400">
          {new Date(bookmark.created_at).toLocaleDateString()}
        </span>
        <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100">
          <a
            href={bookmark.url}
            target="_blank"
            rel="noopener noreferrer"
            className="p-1 hover:bg-gray-200 rounded"
          >
            <ExternalLink className="w-4 h-4 text-gray-500" />
          </a>
          <div className="relative">
            <button
              onClick={() => setMenuOpen(!menuOpen)}
              className="p-1 hover:bg-gray-200 rounded"
            >
              <MoreHorizontal className="w-4 h-4 text-gray-500" />
            </button>
            {menuOpen && (
              <div className="absolute right-0 bottom-full mb-1 bg-white border border-gray-200 rounded-lg shadow-lg py-1 z-10 min-w-[120px]">
                <button
                  onClick={() => {
                    onEdit(bookmark);
                    setMenuOpen(false);
                  }}
                  className="w-full px-3 py-1.5 text-left text-sm hover:bg-gray-100 flex items-center gap-2"
                >
                  <Pencil className="w-4 h-4" /> Edit
                </button>
                <button
                  onClick={() => {
                    onMove(bookmark);
                    setMenuOpen(false);
                  }}
                  className="w-full px-3 py-1.5 text-left text-sm hover:bg-gray-100 flex items-center gap-2"
                >
                  <FolderInput className="w-4 h-4" /> Move
                </button>
                <button
                  onClick={handleDelete}
                  className="w-full px-3 py-1.5 text-left text-sm hover:bg-gray-100 text-red-600 flex items-center gap-2"
                >
                  <Trash2 className="w-4 h-4" /> Delete
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
