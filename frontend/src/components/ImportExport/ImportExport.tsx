import { useState, useRef } from 'react';
import { importExportApi } from '../../api';
import { useBookmarkStore } from '../../stores/bookmarkStore';
import { Download, Upload, FileJson, FileCode, X, Loader2 } from 'lucide-react';
import type { ImportData } from '../../types';

interface ImportExportProps {
  onClose: () => void;
}

export function ImportExport({ onClose }: ImportExportProps) {
  const { fetchBookmarks, fetchGroups } = useBookmarkStore();
  const [isExporting, setIsExporting] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [importResult, setImportResult] = useState<{ groups: number; bookmarks: number } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleExportJson = async () => {
    setIsExporting(true);
    try {
      const data = await importExportApi.exportJson();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      downloadBlob(blob, 'tabos-bookmarks.json');
    } finally {
      setIsExporting(false);
    }
  };

  const handleExportHtml = async () => {
    setIsExporting(true);
    try {
      const html = await importExportApi.exportHtml();
      const blob = new Blob([html], { type: 'text/html' });
      downloadBlob(blob, 'tabos-bookmarks.html');
    } finally {
      setIsExporting(false);
    }
  };

  const downloadBlob = (blob: Blob, filename: string) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsImporting(true);
    setImportResult(null);

    try {
      const text = await file.text();
      let importData: ImportData;

      if (file.name.endsWith('.json')) {
        importData = JSON.parse(text);
      } else if (file.name.endsWith('.html')) {
        importData = parseHtmlBookmarks(text);
      } else {
        throw new Error('Unsupported file format. Please use .json or .html');
      }

      const result = await importExportApi.import(importData);
      setImportResult({ groups: result.groups_created, bookmarks: result.bookmarks_created });
      await fetchGroups();
      await fetchBookmarks();
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Failed to import bookmarks');
    } finally {
      setIsImporting(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-white rounded-xl shadow-xl max-w-lg w-full mx-4">
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200">
          <h3 className="text-lg font-semibold">Import / Export</h3>
          <button onClick={onClose} className="p-1 hover:bg-gray-100 rounded">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-6">
          {/* Export Section */}
          <div>
            <h4 className="font-medium text-gray-900 mb-3 flex items-center gap-2">
              <Download className="w-5 h-5" />
              Export Bookmarks
            </h4>
            <div className="flex gap-3">
              <button
                onClick={handleExportJson}
                disabled={isExporting}
                className="flex-1 flex items-center justify-center gap-2 px-4 py-3 border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-50"
              >
                <FileJson className="w-5 h-5 text-blue-600" />
                <span>Export as JSON</span>
              </button>
              <button
                onClick={handleExportHtml}
                disabled={isExporting}
                className="flex-1 flex items-center justify-center gap-2 px-4 py-3 border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-50"
              >
                <FileCode className="w-5 h-5 text-orange-600" />
                <span>Export as HTML</span>
              </button>
            </div>
          </div>

          <div className="border-t border-gray-200" />

          {/* Import Section */}
          <div>
            <h4 className="font-medium text-gray-900 mb-3 flex items-center gap-2">
              <Upload className="w-5 h-5" />
              Import Bookmarks
            </h4>
            <p className="text-sm text-gray-500 mb-3">
              Import from JSON or HTML bookmark files (Chrome/Firefox export format)
            </p>

            <input
              ref={fileInputRef}
              type="file"
              accept=".json,.html"
              onChange={handleFileSelect}
              className="hidden"
            />

            <button
              onClick={() => fileInputRef.current?.click()}
              disabled={isImporting}
              className="w-full flex items-center justify-center gap-2 px-4 py-3 border-2 border-dashed border-gray-300 rounded-lg hover:border-blue-500 hover:bg-blue-50 disabled:opacity-50"
            >
              {isImporting ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  Importing...
                </>
              ) : (
                <>
                  <Upload className="w-5 h-5" />
                  Select file to import
                </>
              )}
            </button>

            {importResult && (
              <div className="mt-3 p-3 bg-green-50 text-green-700 rounded-lg text-sm">
                Successfully imported {importResult.groups} groups and {importResult.bookmarks} bookmarks!
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function parseHtmlBookmarks(html: string): ImportData {
  const parser = new DOMParser();
  const doc = parser.parseFromString(html, 'text/html');
  const bookmarks: ImportData['bookmarks'] = [];
  const groups: NonNullable<ImportData['groups']> = [];

  function processNode(node: Element, parentName?: string) {
    const children = Array.from(node.children);

    for (const child of children) {
      if (child.tagName === 'DT') {
        const link = child.querySelector(':scope > A');
        const folder = child.querySelector(':scope > H3');

        if (link) {
          bookmarks.push({
            url: link.getAttribute('href') || '',
            title: link.textContent || 'Untitled',
            group_name: parentName,
          });
        }

        if (folder) {
          const folderName = folder.textContent || 'Untitled';
          groups.push({
            name: folderName,
            parent_name: parentName,
          });

          const dl = child.querySelector(':scope > DL');
          if (dl) {
            processNode(dl, folderName);
          }
        }
      }

      if (child.tagName === 'DL') {
        processNode(child, parentName);
      }
    }
  }

  const rootDl = doc.querySelector('DL');
  if (rootDl) {
    processNode(rootDl);
  }

  return { groups, bookmarks };
}
