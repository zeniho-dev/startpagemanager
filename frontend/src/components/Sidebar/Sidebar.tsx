import { useState } from 'react';
import { useBookmarkStore } from '../../stores/bookmarkStore';
import type { GroupTreeNode } from '../../types';
import {
  Folder,
  FolderOpen,
  ChevronRight,
  ChevronDown,
  Plus,
  MoreHorizontal,
  Pencil,
  Trash2,
  Inbox,
} from 'lucide-react';

export function Sidebar() {
  const { groups, selectedGroupId, setSelectedGroup, createGroup, updateGroup, deleteGroup } =
    useBookmarkStore();
  const [expandedGroups, setExpandedGroups] = useState<Set<string>>(new Set());
  const [isCreating, setIsCreating] = useState(false);
  const [newGroupName, setNewGroupName] = useState('');
  const [editingGroupId, setEditingGroupId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState('');
  const [menuOpenId, setMenuOpenId] = useState<string | null>(null);

  const toggleExpand = (groupId: string) => {
    setExpandedGroups((prev) => {
      const next = new Set(prev);
      if (next.has(groupId)) {
        next.delete(groupId);
      } else {
        next.add(groupId);
      }
      return next;
    });
  };

  const handleCreateGroup = async () => {
    if (!newGroupName.trim()) return;
    await createGroup({ name: newGroupName.trim() });
    setNewGroupName('');
    setIsCreating(false);
  };

  const handleEditGroup = async (id: string) => {
    if (!editingName.trim()) return;
    await updateGroup(id, { name: editingName.trim() });
    setEditingGroupId(null);
    setEditingName('');
  };

  const handleDeleteGroup = async (id: string) => {
    if (confirm('Delete this group? Bookmarks will be moved to ungrouped.')) {
      await deleteGroup(id);
      setMenuOpenId(null);
    }
  };

  const renderGroup = (group: GroupTreeNode, depth: number = 0) => {
    const isExpanded = expandedGroups.has(group.id);
    const isSelected = selectedGroupId === group.id;
    const hasChildren = group.children.length > 0;
    const isEditing = editingGroupId === group.id;

    return (
      <div key={group.id}>
        <div
          className={`
            flex items-center gap-1 px-2 py-1.5 cursor-pointer group
            ${isSelected ? 'bg-blue-100 text-blue-700' : 'hover:bg-gray-100'}
          `}
          style={{ paddingLeft: `${8 + depth * 16}px` }}
        >
          {hasChildren ? (
            <button
              onClick={(e) => {
                e.stopPropagation();
                toggleExpand(group.id);
              }}
              className="p-0.5 hover:bg-gray-200 rounded"
            >
              {isExpanded ? (
                <ChevronDown className="w-4 h-4" />
              ) : (
                <ChevronRight className="w-4 h-4" />
              )}
            </button>
          ) : (
            <div className="w-5" />
          )}

          <div
            className="flex-1 flex items-center gap-2 min-w-0"
            onClick={() => setSelectedGroup(group.id)}
          >
            {isExpanded ? (
              <FolderOpen className="w-4 h-4 flex-shrink-0" />
            ) : (
              <Folder className="w-4 h-4 flex-shrink-0" />
            )}

            {isEditing ? (
              <input
                type="text"
                value={editingName}
                onChange={(e) => setEditingName(e.target.value)}
                onBlur={() => handleEditGroup(group.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleEditGroup(group.id);
                  if (e.key === 'Escape') {
                    setEditingGroupId(null);
                    setEditingName('');
                  }
                }}
                className="flex-1 px-1 py-0.5 text-sm border border-blue-400 rounded focus:outline-none"
                autoFocus
                onClick={(e) => e.stopPropagation()}
              />
            ) : (
              <span className="truncate text-sm">{group.icon || ''} {group.name}</span>
            )}
          </div>

          <div className="relative">
            <button
              onClick={(e) => {
                e.stopPropagation();
                setMenuOpenId(menuOpenId === group.id ? null : group.id);
              }}
              className="p-1 opacity-0 group-hover:opacity-100 hover:bg-gray-200 rounded"
            >
              <MoreHorizontal className="w-4 h-4" />
            </button>

            {menuOpenId === group.id && (
              <div className="absolute right-0 top-full mt-1 bg-white border border-gray-200 rounded-lg shadow-lg py-1 z-10 min-w-[120px]">
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    setEditingGroupId(group.id);
                    setEditingName(group.name);
                    setMenuOpenId(null);
                  }}
                  className="w-full px-3 py-1.5 text-left text-sm hover:bg-gray-100 flex items-center gap-2"
                >
                  <Pencil className="w-4 h-4" /> Rename
                </button>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    handleDeleteGroup(group.id);
                  }}
                  className="w-full px-3 py-1.5 text-left text-sm hover:bg-gray-100 text-red-600 flex items-center gap-2"
                >
                  <Trash2 className="w-4 h-4" /> Delete
                </button>
              </div>
            )}
          </div>
        </div>

        {isExpanded &&
          group.children.map((child) => renderGroup(child, depth + 1))}
      </div>
    );
  };

  return (
    <div className="py-2">
      {/* Ungrouped / All bookmarks */}
      <div
        className={`
          flex items-center gap-2 px-4 py-2 cursor-pointer
          ${selectedGroupId === null ? 'bg-blue-100 text-blue-700' : 'hover:bg-gray-100'}
        `}
        onClick={() => setSelectedGroup(null)}
      >
        <Inbox className="w-4 h-4" />
        <span className="text-sm font-medium">All Bookmarks</span>
      </div>

      <div className="border-t border-gray-200 my-2" />

      {/* Groups header */}
      <div className="flex items-center justify-between px-4 py-1">
        <span className="text-xs font-semibold text-gray-500 uppercase">Groups</span>
        <button
          onClick={() => setIsCreating(true)}
          className="p-1 hover:bg-gray-200 rounded"
          title="New group"
        >
          <Plus className="w-4 h-4 text-gray-500" />
        </button>
      </div>

      {/* New group input */}
      {isCreating && (
        <div className="px-4 py-1">
          <input
            type="text"
            value={newGroupName}
            onChange={(e) => setNewGroupName(e.target.value)}
            onBlur={() => {
              if (newGroupName.trim()) handleCreateGroup();
              else setIsCreating(false);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleCreateGroup();
              if (e.key === 'Escape') {
                setIsCreating(false);
                setNewGroupName('');
              }
            }}
            placeholder="Group name..."
            className="w-full px-2 py-1 text-sm border border-blue-400 rounded focus:outline-none"
            autoFocus
          />
        </div>
      )}

      {/* Groups tree */}
      <div className="mt-1">{groups.map((group) => renderGroup(group))}</div>
    </div>
  );
}
