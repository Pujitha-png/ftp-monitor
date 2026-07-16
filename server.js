const { createServer } = require('http');
const { parse } = require('url');
const next = require('next');
const { Server } = require('socket.io');
const path = require('path');

const dev = process.env.NODE_ENV !== 'production';
const hostname = '0.0.0.0';
const port = parseInt(process.env.PORT || '3000', 10);

const app = next({ dev, hostname, port });
const handle = app.getRequestHandler();

global.__ftpState = {
  snapshot: [],
  pollingIntervalMs: parseInt(process.env.POLLING_INTERVAL_MS || '5000', 10),
  ftpConnected: false,
  io: null,
  pollingTimer: null,
};

app.prepare().then(() => {
  const server = createServer(async (req, res) => {
    try {
      const parsedUrl = parse(req.url, true);
      await handle(req, res, parsedUrl);
    } catch (err) {
      console.error('Error occurred handling', req.url, err);
      res.statusCode = 500;
      res.end('internal server error');
    }
  });

  const io = new Server(server, {
    cors: { origin: '*' },
    path: '/socket.io',
  });

  global.__ftpState.io = io;

  io.on('connection', (socket) => {
    console.log('[WS] Client connected:', socket.id);
    socket.emit('fs:snapshot', { snapshot: global.__ftpState.snapshot });
    socket.on('disconnect', () => {
      console.log('[WS] Client disconnected:', socket.id);
    });
  });

  server.listen(port, hostname, () => {
    console.log(`> Ready on http://${hostname}:${port}`);
    startPollingFallback();
  });
});

function startPollingFallback() {
  const BasicFtp = require('basic-ftp');

  const FTP_HOST = process.env.FTP_HOST || 'localhost';
  const FTP_USER = process.env.FTP_USER || 'testuser';
  const FTP_PASS = process.env.FTP_PASS || 'testpass';

  // Files to ignore
  const IGNORED = new Set(['.gitkeep', '.DS_Store', 'Thumbs.db', 'desktop.ini']);

  async function listRecursive(client, dirPath, accumulator) {
    let entries = [];
    try {
      entries = await client.list(dirPath);
    } catch {
      return;
    }

    for (const entry of entries) {
      // Skip hidden files and ignored files
      if (entry.name.startsWith('.') || IGNORED.has(entry.name)) continue;

      const fullPath =
        dirPath === '/' ? `/${entry.name}` : `${dirPath}/${entry.name}`;

      // Normalize modifiedAt to minute precision to avoid false positives
      let modifiedAt = new Date().toISOString();
      if (entry.modifiedAt) {
        const d = new Date(entry.modifiedAt);
        // Round down to the minute to avoid sub-minute timestamp noise
        d.setSeconds(0, 0);
        modifiedAt = d.toISOString();
      }

      accumulator.push({
        path: fullPath,
        name: entry.name,
        type: entry.isDirectory ? 'directory' : 'file',
        size: entry.size,
        modifiedAt,
      });

      if (entry.isDirectory) {
        await listRecursive(client, fullPath, accumulator);
      }
    }
  }

  function diffSnapshots(previous, current) {
    const prevMap = new Map(previous.map((f) => [f.path, f]));
    const currMap = new Map(current.map((f) => [f.path, f]));

    const added = [];
    const modified = [];
    const deleted = [];

    for (const [p, currFile] of currMap) {
      const prevFile = prevMap.get(p);
      if (!prevFile) {
        added.push(currFile);
      } else if (
        prevFile.size !== currFile.size ||
        prevFile.modifiedAt !== currFile.modifiedAt
      ) {
        modified.push(currFile);
      }
    }

    for (const [p, prevFile] of prevMap) {
      if (!currMap.has(p)) deleted.push(prevFile);
    }

    return { added, modified, deleted };
  }

  // Track which files we already reported as modified
  // to avoid broadcasting the same change repeatedly
  const reportedModified = new Map();

  async function poll() {
    const state = global.__ftpState;
    if (!state) return;

    const client = new BasicFtp.Client();
    client.ftp.verbose = false;

    try {
      await client.access({
        host: FTP_HOST,
        user: FTP_USER,
        password: FTP_PASS,
        secure: false,
        port: 21,
      });

      const currentSnapshot = [];
      await listRecursive(client, '/', currentSnapshot);

      try { client.close(); } catch {}

      state.ftpConnected = true;

      const diff = diffSnapshots(state.snapshot, currentSnapshot);
      state.snapshot = currentSnapshot;

      // Filter out already-reported modifications
      const newModified = diff.modified.filter((f) => {
        const key = `${f.path}:${f.modifiedAt}:${f.size}`;
        if (reportedModified.get(f.path) === key) return false;
        reportedModified.set(f.path, key);
        return true;
      });

      // Clean up deleted files from reportedModified
      for (const f of diff.deleted) {
        reportedModified.delete(f.path);
      }

      const filteredDiff = {
        added: diff.added,
        modified: newModified,
        deleted: diff.deleted,
      };

      const hasChanges =
        filteredDiff.added.length > 0 ||
        filteredDiff.modified.length > 0 ||
        filteredDiff.deleted.length > 0;

      if (hasChanges && state.io) {
        console.log('[Polling] Broadcasting diff:', {
          added: filteredDiff.added.length,
          modified: filteredDiff.modified.length,
          deleted: filteredDiff.deleted.length,
        });
        state.io.emit('fs:diff', filteredDiff);
      }

    } catch (err) {
      console.error('[Polling] FTP error:', err.message);
      state.ftpConnected = false;
      try { client.close(); } catch {}
    }
  }

  function scheduleNext() {
    const state = global.__ftpState;
    if (!state) return;
    if (state.pollingTimer) clearTimeout(state.pollingTimer);
    state.pollingTimer = setTimeout(async () => {
      await poll();
      scheduleNext();
    }, state.pollingIntervalMs);
  }

  console.log('[Polling] Polling service started');
  // Run first poll immediately
  poll().then(() => scheduleNext());
}