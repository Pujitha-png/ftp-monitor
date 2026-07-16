'use client';

import { FtpFile } from '@/types';

interface ActivityItem {
  id: string;
  changeType: 'added' | 'modified' | 'deleted';
  file: FtpFile;
  timestamp: string;
}

interface ActivityFeedProps {
  activities: ActivityItem[];
}

function toBase64(str: string): string {
  if (typeof window !== 'undefined') {
    return btoa(unescape(encodeURIComponent(str)));
  }
  return Buffer.from(str).toString('base64');
}

const badgeStyles: Record<string, string> = {
  added: 'bg-emerald-900 text-emerald-300',
  modified: 'bg-amber-900 text-amber-300',
  deleted: 'bg-red-900 text-red-300',
};

export default function ActivityFeed({ activities }: ActivityFeedProps) {
  return (
    <div data-test-id="activity-feed" className="divide-y divide-slate-700">
      {activities.length === 0 ? (
        <p className="p-4 text-slate-500 text-sm text-center">
          No activity yet. Changes will appear here.
        </p>
      ) : (
        activities.map((item) => {
          const base64Path = toBase64(item.file.path);
          return (
            <div
              key={item.id}
              data-test-id={`activity-item-${item.changeType}-${base64Path}`}
              className="px-4 py-3 hover:bg-slate-700 transition-colors"
            >
              <div className="flex items-center gap-2 mb-1">
                <span
                  className={`text-xs font-bold px-1.5 py-0.5 rounded uppercase ${badgeStyles[item.changeType]}`}
                >
                  {item.changeType}
                </span>
                <span className="text-xs text-slate-400">
                  {new Date(item.timestamp).toLocaleTimeString()}
                </span>
              </div>
              <p className="text-sm text-slate-300 truncate" title={item.file.path}>
                {item.file.path}
              </p>
              {item.changeType !== 'deleted' && (
                <p className="text-xs text-slate-500 mt-0.5">
                  {(item.file.size / 1024).toFixed(1)} KB
                </p>
              )}
            </div>
          );
        })
      )}
    </div>
  );
}