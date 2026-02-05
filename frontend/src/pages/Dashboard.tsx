import { useEffect, useState } from 'react';
import { Layout } from '../components/Layout';
import { Sidebar } from '../components/Sidebar';
import { BookmarkList } from '../components/BookmarkList';
import { ImportExport } from '../components/ImportExport';
import { useBookmarkStore } from '../stores/bookmarkStore';
import { Settings, Key, Upload } from 'lucide-react';
import { authApi } from '../api';
import type { ApiToken } from '../types';

export function DashboardPage() {
  const { fetchBookmarks, fetchGroups, selectedGroupId } = useBookmarkStore();
  const [showSettings, setShowSettings] = useState(false);
  const [showImportExport, setShowImportExport] = useState(false);

  useEffect(() => {
    fetchGroups();
    fetchBookmarks(selectedGroupId);
  }, []);

  const sidebar = (
    <div className="flex flex-col h-full">
      <Sidebar />
      <div className="mt-auto border-t border-gray-200 p-2">
        <button
          onClick={() => setShowImportExport(true)}
          className="w-full flex items-center gap-2 px-3 py-2 text-sm text-gray-600 hover:bg-gray-100 rounded-lg"
        >
          <Upload className="w-4 h-4" />
          Import / Export
        </button>
        <button
          onClick={() => setShowSettings(true)}
          className="w-full flex items-center gap-2 px-3 py-2 text-sm text-gray-600 hover:bg-gray-100 rounded-lg"
        >
          <Settings className="w-4 h-4" />
          Settings
        </button>
      </div>
    </div>
  );

  return (
    <>
      <Layout sidebar={sidebar}>
        <BookmarkList />
      </Layout>

      {showImportExport && <ImportExport onClose={() => setShowImportExport(false)} />}

      {showSettings && <SettingsModal onClose={() => setShowSettings(false)} />}
    </>
  );
}

function SettingsModal({ onClose }: { onClose: () => void }) {
  const [tokens, setTokens] = useState<ApiToken[]>([]);
  const [newTokenName, setNewTokenName] = useState('');
  const [generatedToken, setGeneratedToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    loadTokens();
  }, []);

  const loadTokens = async () => {
    setIsLoading(true);
    try {
      const data = await authApi.getTokens();
      setTokens(data);
    } finally {
      setIsLoading(false);
    }
  };

  const handleCreateToken = async () => {
    const result = await authApi.createToken(newTokenName || undefined);
    setGeneratedToken(result.token);
    setNewTokenName('');
    loadTokens();
  };

  const handleDeleteToken = async (id: string) => {
    if (confirm('Delete this API token?')) {
      await authApi.deleteToken(id);
      loadTokens();
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    alert('Copied to clipboard!');
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-white rounded-xl shadow-xl max-w-lg w-full mx-4 max-h-[80vh] overflow-hidden flex flex-col">
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200">
          <h3 className="text-lg font-semibold flex items-center gap-2">
            <Settings className="w-5 h-5" />
            Settings
          </h3>
          <button onClick={onClose} className="p-1 hover:bg-gray-100 rounded">
            <span className="text-xl">&times;</span>
          </button>
        </div>

        <div className="p-6 overflow-y-auto">
          <div>
            <h4 className="font-medium text-gray-900 mb-3 flex items-center gap-2">
              <Key className="w-5 h-5" />
              API Tokens
            </h4>
            <p className="text-sm text-gray-500 mb-4">
              Generate tokens for the browser extension or API access.
            </p>

            {/* Create token */}
            <div className="flex gap-2 mb-4">
              <input
                type="text"
                value={newTokenName}
                onChange={(e) => setNewTokenName(e.target.value)}
                placeholder="Token name (optional)"
                className="flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <button
                onClick={handleCreateToken}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
              >
                Generate
              </button>
            </div>

            {/* Generated token */}
            {generatedToken && (
              <div className="mb-4 p-3 bg-green-50 border border-green-200 rounded-lg">
                <p className="text-sm text-green-700 mb-2">
                  Token created! Copy it now - you won't see it again.
                </p>
                <div className="flex gap-2">
                  <code className="flex-1 px-2 py-1 bg-white border border-green-300 rounded text-sm font-mono overflow-x-auto">
                    {generatedToken}
                  </code>
                  <button
                    onClick={() => copyToClipboard(generatedToken)}
                    className="px-3 py-1 bg-green-600 text-white rounded text-sm hover:bg-green-700"
                  >
                    Copy
                  </button>
                </div>
              </div>
            )}

            {/* Token list */}
            {isLoading ? (
              <p className="text-gray-500">Loading...</p>
            ) : tokens.length === 0 ? (
              <p className="text-gray-500 text-sm">No API tokens yet.</p>
            ) : (
              <div className="space-y-2">
                {tokens.map((token) => (
                  <div
                    key={token.id}
                    className="flex items-center justify-between px-3 py-2 bg-gray-50 rounded-lg"
                  >
                    <div>
                      <span className="font-medium text-sm">
                        {token.name || 'Unnamed token'}
                      </span>
                      <p className="text-xs text-gray-500">
                        Created: {new Date(token.created_at).toLocaleDateString()}
                        {token.last_used_at && (
                          <> • Last used: {new Date(token.last_used_at).toLocaleDateString()}</>
                        )}
                      </p>
                    </div>
                    <button
                      onClick={() => handleDeleteToken(token.id)}
                      className="px-2 py-1 text-red-600 hover:bg-red-50 rounded text-sm"
                    >
                      Delete
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
