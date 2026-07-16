import { getFtpManager } from './ftpClient';
import { diffSnapshots } from './diffSnapshots';
import { FileSnapshot } from '@/types';

export function startPolling(): void {
  scheduleNextPoll();
}

function scheduleNextPoll(): void {
  const state = global.__ftpState;
  if (state.pollingTimer) {
    clearTimeout(state.pollingTimer);
  }
  state.pollingTimer = setTimeout(async () => {
    await poll();
    scheduleNextPoll();
  }, state.pollingIntervalMs);
}

async function poll(): Promise<void> {
  const state = global.__ftpState;
  const manager = getFtpManager();

  let currentSnapshot: FileSnapshot = [];
  try {
    currentSnapshot = await manager.listRecursive('/');
    state.ftpConnected = true;
  } catch (err) {
    console.error('[Polling] FTP error:', err);
    state.ftpConnected = false;
    return;
  }

  const previousSnapshot: FileSnapshot = state.snapshot;
  const diff = diffSnapshots(previousSnapshot, currentSnapshot);

  // Update in-memory snapshot
  state.snapshot = currentSnapshot;

  // Broadcast diff only if there are changes
  const hasChanges =
    diff.added.length > 0 ||
    diff.modified.length > 0 ||
    diff.deleted.length > 0;

  if (hasChanges && state.io) {
    console.log('[Polling] Broadcasting diff:', {
      added: diff.added.length,
      modified: diff.modified.length,
      deleted: diff.deleted.length,
    });
    state.io.emit('fs:diff', diff);
  }
}