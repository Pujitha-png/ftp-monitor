import * as ftp from "basic-ftp";
import { PassThrough } from "stream";
import { FtpFile } from "@/types";

const FTP_HOST = process.env.FTP_HOST || "localhost";
const FTP_USER = process.env.FTP_USER || "testuser";
const FTP_PASS = process.env.FTP_PASS || "testpass";
const FTP_SECURE = process.env.FTP_SECURE === "true";

class FtpClientManager {
  private client: ftp.Client;
  private connected: boolean = false;

  constructor() {
    this.client = new ftp.Client();
    this.client.ftp.verbose = false;
  }

  async connect(): Promise<void> {
    if (this.connected) return;

    try {
      await this.client.access({
        host: FTP_HOST,
        user: FTP_USER,
        password: FTP_PASS,
        secure: FTP_SECURE,
        port: 21,
      });

      this.connected = true;

      if (global.__ftpState) {
        global.__ftpState.ftpConnected = true;
      }

      console.log("[FTP] Connected to FTP server");
    } catch (err) {
      this.connected = false;

      if (global.__ftpState) {
        global.__ftpState.ftpConnected = false;
      }

      throw err;
    }
  }

  async ensureConnected(): Promise<void> {
    if (!this.connected || this.client.closed) {
      this.client = new ftp.Client();
      this.client.ftp.verbose = false;
      this.connected = false;
      await this.connect();
    }
  }

  async listRecursive(remotePath: string = "/"): Promise<FtpFile[]> {
    await this.ensureConnected();

    const files: FtpFile[] = [];
    await this._listDir(remotePath, files);

    return files;
  }

  private async _listDir(
    dirPath: string,
    accumulator: FtpFile[]
  ): Promise<void> {
    let entries: ftp.FileInfo[] = [];

    try {
      entries = await this.client.list(dirPath);
    } catch {
      return;
    }

    for (const entry of entries) {
      const fullPath =
        dirPath === "/" ? `/${entry.name}` : `${dirPath}/${entry.name}`;

      const ftpFile: FtpFile = {
        path: fullPath,
        name: entry.name,
        type: entry.isDirectory ? "directory" : "file",
        size: entry.size,
        modifiedAt: entry.modifiedAt
          ? entry.modifiedAt.toISOString()
          : new Date().toISOString(),
      };

      accumulator.push(ftpFile);

      if (entry.isDirectory) {
        await this._listDir(fullPath, accumulator);
      }
    }
  }

  async downloadToBuffer(remotePath: string): Promise<Buffer> {
    await this.ensureConnected();

    const stream = new PassThrough();
    const chunks: Buffer[] = [];

    stream.on("data", (chunk: Buffer) => {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    });

    await this.client.downloadTo(stream, remotePath);

    return Buffer.concat(chunks);
  }

  async checkConnected(): Promise<boolean> {
    try {
      await this.ensureConnected();
      await this.client.pwd();

      this.connected = true;

      if (global.__ftpState) {
        global.__ftpState.ftpConnected = true;
      }

      return true;
    } catch {
      this.connected = false;

      if (global.__ftpState) {
        global.__ftpState.ftpConnected = false;
      }

      return false;
    }
  }

  disconnect(): void {
    try {
      this.client.close();
    } catch {}

    this.connected = false;

    if (global.__ftpState) {
      global.__ftpState.ftpConnected = false;
    }
  }
}

// Singleton instance
let ftpManager: FtpClientManager | null = null;

export function getFtpManager(): FtpClientManager {
  if (!ftpManager) {
    ftpManager = new FtpClientManager();
  }

  return ftpManager;
}