import type { ManifestFileState } from "./SyncPlanner";

export interface SyncFile {
  path: string;
  content: ArrayBuffer;
  mtime: number;
  size: number;
}

export interface SyncManifest {
  version: 2;
  files: Record<string, ManifestFileState>;
  timestamp: number;
  vaultName: string;
}

export abstract class CloudProvider {
  abstract readonly name: string;
  abstract readonly icon: string;

  abstract connect(): Promise<boolean>;
  abstract disconnect(): Promise<void>;
  abstract isConnected(): boolean;

  abstract listFiles(prefix: string): Promise<{ path: string; mtime: number; size: number }[]>;
  /**
   * Optional guard for providers that allow duplicate names in one folder
   * (e.g. Google Drive): trash extra copies sharing the same path, keeping
   * the newest, before the sync plan is built. Returns one entry per
   * de-duplicated path. Providers without duplicate names omit this.
   */
  dedupeRemoteDuplicates?(): Promise<{ path: string; trashed: number }[]>;
  abstract downloadFile(path: string): Promise<SyncFile>;
  abstract uploadFile(path: string, content: ArrayBuffer, mtime: number): Promise<void>;
  abstract deleteFile(path: string): Promise<void>;
  abstract testConnection(): Promise<{ success: boolean; message: string }>;

  abstract getSettingsDisplay(): Record<string, string>;
}
