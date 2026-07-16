'use client';

import { useEffect, useState, useCallback } from 'react';
import { io, Socket } from 'socket.io-client';
import { FtpFile, SnapshotDiff } from '@/types';
import FileTree from './FileTree';
import ActivityFeed from './ActivityFeed';
import FilePreview from './FilePreview';

interface ActivityItem {
  id: string;
  changeType: 'added' | 'modified' | 'deleted';
  file: FtpFile;
  timestamp: string;
}

export default function Dashboard() {
  const [files, setFiles] = useState<FtpFile[]>([]);
  const [activities, setActivities] = useState<ActivityItem[]>([]);
  const [selectedFile, setSelectedFile] = useState<FtpFile | null>(null);
  const [connected, setConnected] = useState(false);
  const [pollingInterval, setPollingInterval] = useState<number | null>(null);

  const addActivities = useCallback((diff: SnapshotDiff) => {
    const timestamp = new Date().toISOString();
    const newItems: ActivityItem[] = [
      ...diff.added.map((f) => ({
        id: `${timestamp}-added-${f.path}`,
        changeType: 'added' as const,
        file: f,
        timestamp,
      })),
      ...diff.modified.map((f) => ({
        id: `${timestamp}-modified-${f.path}`,
        changeType: 'modified' as const,
        file: f,
        timestamp,
      })),
      ...diff.deleted.map((f) => ({
        id: `${timestamp}-deleted-${f.path}`,
        changeType: 'deleted' as const,
        file: f,
        timestamp,
      })),
    ];

    setActivities((prev) => [...newItems, ...prev].slice(0, 100));
  }, []);

  useEffect(() => {
    const wsUrl = process.env.NEXT_PUBLIC_WS_URL || 'ws://localhost:3000';
    const socket: Socket = io(wsUrl, { path: '/socket.io' });

    socket.on('connect', () => {
      setConnected(true);
      console.log('[WS] Connected');
    });

    socket.on('disconnect', () => {
      setConnected(false);
      console.log('[WS] Disconnected');
    });

    socket.on('fs:snapshot', ({ snapshot }: { snapshot: FtpFile[] }) => {
      setFiles(snapshot);
    });

    socket.on('fs:diff', (diff: SnapshotDiff) => {
      setFiles((prevFiles) => {
        let updated = [...prevFiles];

        // Remove deleted
        const deletedPaths = new Set(diff.deleted.map((f) => f.path));
        updated = updated.filter((f) => !deletedPaths.has(f.path));

        // Update modified
        const modifiedMap = new Map(diff.modified.map((f) => [f.path, f]));
        updated = updated.map((f) => modifiedMap.get(f.path) ?? f);

        // Add new
        updated = [...updated, ...diff.added];

        return updated;
      });

      addActivities(diff);
    });

    return () => {
      socket.disconnect();
    };
  }, [addActivities]);

  // Fetch initial polling interval
  useEffect(() => {
    fetch('/api/config')
      .then((r) => r.json())
      .then((data) => setPollingInterval(data.pollingIntervalMs))
      .catch(() => {});
  }, []);

  const handleUpdateInterval = async (ms: number) => {
    const res = await fetch('/api/config', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pollingIntervalMs: ms }),
    });
    const data = await res.json();
    setPollingInterval(data.pollingIntervalMs);
  };

  return (
    <div className="min-h-screen bg-slate-900 text-slate-100 flex flex-col">
      {/* Header */}
      <header className="bg-slate-800 border-b border-slate-700 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-3 h-3 rounded-full bg-emerald-400 animate-pulse" />
          <h1 className="text-xl font-bold text-white">FTP Monitor</h1>
        </div>
        <div className="flex items-center gap-4 text-sm">
          <span
            className={`px-2 py-1 rounded text-xs font-medium ${
              connected
                ? 'bg-emerald-900 text-emerald-300'
                : 'bg-red-900 text-red-300'
            }`}
          >
            WS: {connected ? 'Connected' : 'Disconnected'}
          </span>
          {pollingInterval !== null && (
            <div className="flex items-center gap-2">
              <span className="text-slate-400">Poll interval:</span>
              <select
                className="bg-slate-700 text-slate-100 text-xs rounded px-2 py-1 border border-slate-600"
                value={pollingInterval}
                onChange={(e) => handleUpdateInterval(Number(e.target.value))}
              >
                {[2000, 5000, 10000, 30000].map((ms) => (
                  <option key={ms} value={ms}>
                    {ms / 1000}s
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
      </header>

      {/* Main content */}
      <div className="flex flex-1 overflow-hidden">
        {/* File Tree */}
        <aside className="w-72 bg-slate-800 border-r border-slate-700 overflow-y-auto">
          <div className="px-4 py-3 border-b border-slate-700">
            <h2 className="text-sm font-semibold text-slate-300 uppercase tracking-wider">
              File Tree
            </h2>
          </div>
          <FileTree
            files={files}
            selectedFile={selectedFile}
            onSelectFile={setSelectedFile}
          />
        </aside>

        {/* Preview Panel */}
        <main className="flex-1 overflow-y-auto bg-slate-900">
          <FilePreview file={selectedFile} />
        </main>

        {/* Activity Feed */}
        <aside className="w-80 bg-slate-800 border-l border-slate-700 overflow-y-auto">
          <div className="px-4 py-3 border-b border-slate-700">
            <h2 className="text-sm font-semibold text-slate-300 uppercase tracking-wider">
              Activity Feed
            </h2>
          </div>
          <ActivityFeed activities={activities} />
        </aside>
      </div>
    </div>
  );
}