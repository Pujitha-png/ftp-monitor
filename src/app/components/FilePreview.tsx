'use client';

import { useEffect, useState } from 'react';
import { FtpFile } from '@/types';

interface FilePreviewProps {
  file: FtpFile | null;
}

export default function FilePreview({ file }: FilePreviewProps) {
  const [content, setContent] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!file || file.type === 'directory') {
      setContent(null);
      setError(null);
      return;
    }

    setLoading(true);
    setError(null);
    setContent(null);

    fetch(`/api/ftp/preview?path=${encodeURIComponent(file.path)}`)
      .then(async (res) => {
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}: ${res.statusText}`);
        }
        const contentType = res.headers.get('content-type') || '';
        if (
          contentType.startsWith('text/') ||
          contentType.includes('json') ||
          contentType.includes('xml')
        ) {
          return res.text();
        }
        return '[Binary file — cannot preview]';
      })
      .then((text) => setContent(text))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [file]);

  return (
    <div
      data-test-id="file-preview-panel"
      className="h-full flex flex-col"
    >
      {!file ? (
        <div className="flex-1 flex items-center justify-center text-slate-500 text-sm">
          <div className="text-center">
            <div className="text-4xl mb-3">📂</div>
            <p>Select a file to preview its contents</p>
          </div>
        </div>
      ) : (
        <>
          <div className="px-6 py-3 border-b border-slate-700 bg-slate-800">
            <div className="flex items-center gap-2">
              <span className="text-lg">📄</span>
              <div>
                <p className="text-sm font-semibold text-white">{file.name}</p>
                <p className="text-xs text-slate-400">{file.path}</p>
              </div>
            </div>
            <div className="flex gap-4 mt-2 text-xs text-slate-400">
              <span>Size: {(file.size / 1024).toFixed(2)} KB</span>
              <span>
                Modified: {new Date(file.modifiedAt).toLocaleString()}
              </span>
            </div>
          </div>
          <div className="flex-1 overflow-auto p-6">
            {loading && (
              <div className="text-slate-400 text-sm animate-pulse">
                Loading file content…
              </div>
            )}
            {error && (
              <div className="text-red-400 text-sm bg-red-900/20 p-3 rounded border border-red-800">
                Error: {error}
              </div>
            )}
            {content !== null && !loading && (
              <pre className="text-sm text-slate-300 whitespace-pre-wrap font-mono bg-slate-800 p-4 rounded border border-slate-700 overflow-auto">
                {content}
              </pre>
            )}
          </div>
        </>
      )}
    </div>
  );
}