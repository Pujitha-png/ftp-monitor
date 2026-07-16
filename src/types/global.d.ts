import { Server } from 'socket.io';
import { FileSnapshot } from './index';

declare global {
  var __ftpState: {
    snapshot: FileSnapshot;
    pollingIntervalMs: number;
    ftpConnected: boolean;
    io: Server | null;
    pollingTimer: ReturnType<typeof setTimeout> | null;
  };
}

export {};