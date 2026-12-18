import { App, Modal, Notice, Plugin, PluginManifest, TFile } from "obsidian";
import { SyncService, SyncEvent } from "./src/sync/SyncService";
import { S3Provider } from "./src/providers/S3Provider";
import { WebDAVProvider } from "./src/providers/WebDAVProvider";
import { DropboxProvider } from "./src/providers/DropboxProvider";
import { OneDriveProvider } from "./src/providers/OneDriveProvider";
import { GoogleDriveProvider } from "./src/providers/GoogleDriveProvider";
import { BoxProvider } from "./src/providers/BoxProvider";
import { Encryption } from "./src/sync/Encryption";
import { CloudProvider } from "./src/sync/CloudProvider";
import { SyncStatusBar } from "./src/ui/SyncStatusBar";
import { SyncSaveSettingsTab } from "./src/ui/SettingsTab";

export interface SyncLogEntry {
  type: string;
  message: string;
  timestamp: number;
}

interface WebDAVAccount {
  id: string;
  name: string;
  url: string;
  username: string;
  password: string;
  path: string;
}

interface SyncSaveSettings {
  activeProvider: string | null;
  enabledProviders: string[];
  s3: { endpoint: string; region: string; accessKeyId: string; secretAccessKey: string; bucket: string; prefix: string; accountName?: string };
  webdav: { 
    url: string; 
    username: string; 
    password: string; 
    path: string; 
    accountName?: string;
    accounts: WebDAVAccount[];
    activeAccountId: string | null;
  };
  dropbox: { authType: string; accessToken: string; refreshToken: string; clientId: string; appFolder: boolean; codeVerifier?: string; accountName?: string };
  onedrive: { authType: string; accessToken: string; refreshToken?: string; clientId?: string; useAppFolder: boolean; codeVerifier?: string; accountName?: string };
  googledrive: { authType: string; accessToken: string; clientId: string; clientSecret: string; refreshToken: string; codeVerifier?: string; accountName?: string };
  box: { authType: string; accessToken: string; clientId: string; clientSecret: string; refreshToken: string; authHelperUrl?: string; accountName?: string };
  encryptionPassword: string;
  syncOnSave: boolean;
  syncInterval: number;
  skipHidden: boolean;
  skipPaths: string[];
  syncConfig: boolean;
  conflictStrategy: string;
  syncMode: string;
  confirmSyncModeBeforeSync: boolean;
  localDeleteDestination: "system-trash" | "obsidian-trash";
  largeChangeThreshold: number;
  trashRetentionDays: number;
  trashCleanupIntervalHours: number;
  showLastSyncInStatusBar: boolean;
  lastSuccessSyncTime: number;
  remoteBaseDir: string;
  deviceId: string;
}

const DEFAULT_SETTINGS: SyncSaveSettings = {
  activeProvider: "s3",
  enabledProviders: [],
  s3: { endpoint: "", region: "us-east-1", accessKeyId: "", secretAccessKey: "", bucket: "", prefix: "", accountName: "" },
  webdav: { 
    url: "", 
    username: "", 
    password: "", 
    path: "SyncSaveObsidian", 
    accountName: "",
    accounts: [],
    activeAccountId: null
  },
  dropbox: { authType: "oauth2", accessToken: "", refreshToken: "", clientId: "", appFolder: true, codeVerifier: "", accountName: "" },
  onedrive: { authType: "oauth2", accessToken: "", refreshToken: "", clientId: "", useAppFolder: true, codeVerifier: "", accountName: "" },
  googledrive: { authType: "developer", accessToken: "", clientId: "", clientSecret: "", refreshToken: "", codeVerifier: "", accountName: "" },
  box: { authType: "one_click", accessToken: "", clientId: "", clientSecret: "", refreshToken: "", authHelperUrl: "https://sync-save-obsidian.vercel.app", accountName: "" },
  encryptionPassword: "",
  syncOnSave: false,
  syncInterval: 0,
  skipHidden: true,
  skipPaths: [],
  syncConfig: false,
  conflictStrategy: "keep-newer",
  syncMode: "bidirectional",
  confirmSyncModeBeforeSync: true,
  localDeleteDestination: "system-trash",
  largeChangeThreshold: 50,
  trashRetentionDays: 30,
  trashCleanupIntervalHours: 24,
  showLastSyncInStatusBar: true,
  lastSuccessSyncTime: 0,
  remoteBaseDir: "",
  deviceId: "",
};

export default class SyncSavePlugin extends Plugin {
  settings: SyncSaveSettings;
  syncLog: SyncLogEntry[] = [];
  lastSyncSummary: { time: number; provider: string; total: number; success: number; failed: number; trashed: number } | null = null;
  settingsTab: SyncSaveSettingsTab | null = null;
  syncStatusBar: SyncStatusBar;
  private ribbonIcon: HTMLElement;

  async onload(): Promise<void> {
    await this.loadSettings();

    this.settingsTab = new SyncSaveSettingsTab(this.app, this);
    this.addSettingTab(this.settingsTab);

    this.syncStatusBar = new SyncStatusBar(this.addStatusBarItem(), this);

    this.ribbonIcon = this.addRibbonIcon("sync", "同步備份（同步中再按一次可停止）", () => {
      if (this.isCurrentlySyncing) this.stopSync();
      else this.manualSync();
    });
    this.ribbonIcon.addClass("sync-ribbon-icon");

    this.addCommand({
      id: "sync-now",
      name: "立即同步",
      callback: () => this.manualSync(),
    });

    this.addCommand({
      id: "sync-stop",
      name: "停止同步",
      callback: () => this.stopSync(),
    });

    this.addCommand({
      id: "sync-open-settings",
      name: "開啟同步設定",
      callback: () => {
        (this.app as any).setting.open();
        (this.app as any).setting.openTabById(this.manifest.id);
      },
    });

    this.addCommand({
      id: "sync-clean-trash",
      name: "清除雲端垃圾桶",
      callback: () => this.cleanupTrashNow(),
    });

    this.registerEvent(
      this.app.vault.on("modify", (file) => {
        if (this.settings.syncOnSave && file instanceof TFile) {
          this.manualSync({ skipConfirm: true });
        }
      })
    );

    this.registerObsidianProtocolHandler("sync-save-auth", async (params) => {
      const { provider, access_token, refresh_token, code, state } = params;

      if (provider === "box") {
        if (access_token && refresh_token) {
          this.settings.box.accessToken = access_token;
          this.settings.box.refreshToken = refresh_token;
          this.settings.box.authType = "oauth2";
          this.settings.box.clientId = "";
          this.settings.box.clientSecret = "";
          await this.saveSettings();
          new Notice("同步備份：Box 雲端一鍵授權成功！");

          // 獲取帳號 Email
          const boxProv = this.getProvider("box");
          if (boxProv) {
            const res = await boxProv.testConnection();
            if (res.success) {
              this.settings.box.accountName = res.message.replace("Connected as ", "").replace("已連線為 ", "");
              await this.saveSettings();
            }
          }
          
          // 重新整理目前顯示的設定頁面
          const setting = (this.app as any).setting;
          if (setting && setting.activeTab && setting.activeTab.id === this.manifest.id) {
            setting.activeTab.display();
          }
        } else {
          new Notice("同步備份：Box 一鍵授權失敗，未取得金鑰");
        }
      }

      if (state === "dropbox" || provider === "dropbox") {
        const finalCode = code || params.code;
        if (finalCode) {
          const providerInstance = this.getProvider("dropbox");
          if (providerInstance && providerInstance.name === "Dropbox") {
            const res = await (providerInstance as any).authorizeWithCode(finalCode, this.settings.dropbox.codeVerifier);
            new Notice(res.message);
            if (res.success) {
              this.settings.dropbox.codeVerifier = "";
              await this.saveSettings();

              // 獲取帳號 Email
              const res2 = await providerInstance.testConnection();
              if (res2.success) {
                this.settings.dropbox.accountName = res2.message.replace("Connected as ", "").replace("已連線為 ", "");
                await this.saveSettings();
              }
              
              const setting = (this.app as any).setting;
              if (setting && setting.activeTab && setting.activeTab.id === this.manifest.id) {
                setting.activeTab.display();
              }
            }
          }
        }
      }

      if (state === "onedrive" || provider === "onedrive") {
        const finalCode = code || params.code;
        if (finalCode) {
          const providerInstance = this.getProvider("onedrive");
          if (providerInstance && providerInstance.name === "OneDrive") {
            const res = await (providerInstance as any).authorizeWithCode(finalCode, this.settings.onedrive.codeVerifier);
            new Notice(res.message);
            if (res.success) {
              this.settings.onedrive.codeVerifier = "";
              await this.saveSettings();

              // 獲取帳號 Email
              const res2 = await providerInstance.testConnection();
              if (res2.success) {
                this.settings.onedrive.accountName = res2.message.replace("Connected as ", "").replace("已連線為 ", "");
                await this.saveSettings();
              }
              
              const setting = (this.app as any).setting;
              if (setting && setting.activeTab && setting.activeTab.id === this.manifest.id) {
                setting.activeTab.display();
              }
            }
          }
        }
      }
    });

    const handleOneDriveAuthCallback = async (params: any) => {
      console.log("[SyncSave] OneDrive callback received, params:", JSON.stringify(params));
      const finalCode = params.code;
      if (!finalCode) {
        console.error("[SyncSave] No code in callback params");
        new Notice("OneDrive 授權失敗：未收到授權碼");
        return;
      }
      const providerInstance = this.getProvider("onedrive");
      if (!providerInstance || providerInstance.name !== "OneDrive") {
        console.error("[SyncSave] Could not get OneDrive provider");
        return;
      }
      console.log("[SyncSave] codeVerifier:", this.settings.onedrive.codeVerifier?.substring(0, 10) + "...");
      const res = await (providerInstance as any).authorizeWithCode(finalCode, this.settings.onedrive.codeVerifier);
      console.log("[SyncSave] authorizeWithCode result:", res);
      new Notice(res.message);
      if (res.success) {
        this.settings.onedrive.codeVerifier = "";
        await this.saveSettings();

        // 獲取帳號 Email
        const res2 = await providerInstance.testConnection();
        if (res2.success) {
          this.settings.onedrive.accountName = res2.message.replace("Connected as ", "").replace("已連線為 ", "");
          await this.saveSettings();
        }
        
        const setting = (this.app as any).setting;
        if (setting && setting.activeTab && setting.activeTab.id === this.manifest.id) {
          setting.activeTab.display();
        }
      }
    };

    this.registerObsidianProtocolHandler("sync-save-cb-onedrive", handleOneDriveAuthCallback);
    this.registerObsidianProtocolHandler("sync-save-cb-onedrivefull", handleOneDriveAuthCallback);

    if (this.settings.syncInterval > 0) {
      this.restartAutoSync();
    }
    if (this.settings.trashCleanupIntervalHours > 0) {
      this.restartTrashCleanupTimer();
    }

    this.log("同步備份已載入");
  }

  onunload(): void {
    const provider = this.getProvider();
    provider?.disconnect();
    if (this.trashCleanupTimer !== null) {
      window.clearInterval(this.trashCleanupTimer);
      this.trashCleanupTimer = null;
    }
  }

  getProvider(providerId?: string): CloudProvider | null {
    const s = this.settings;
    const target = providerId || s.activeProvider;
    const remoteBaseDir = s.remoteBaseDir;
    switch (target) {
      case "s3":
        return new S3Provider(s.s3, remoteBaseDir);
      case "webdav":
        {
          const activeId = s.webdav.activeAccountId;
          const activeAccount = s.webdav.accounts.find(a => a.id === activeId) || {
            url: s.webdav.url,
            username: s.webdav.username,
            password: s.webdav.password,
            path: s.webdav.path
          };
          return new WebDAVProvider(activeAccount, remoteBaseDir);
        }
      case "dropbox":
        return new DropboxProvider(s.dropbox, remoteBaseDir, () => this.saveSettings());
      case "onedrive":
        return new OneDriveProvider(s.onedrive, remoteBaseDir, () => this.saveSettings());
      case "googledrive":
        return new GoogleDriveProvider(s.googledrive, remoteBaseDir, () => this.saveSettings());
      case "box":
        return new BoxProvider(s.box, remoteBaseDir, () => this.saveSettings());
      default:
        return null;
    }
  }

  private isCurrentlySyncing = false;
  private activeSyncService: SyncService | null = null;
  private stopRequestedByUser = false;
  private pendingConflictCopyPaths: string[] | null = null;

  stopSync(): void {
    if (!this.isCurrentlySyncing || !this.activeSyncService) {
      new Notice("同步備份：目前沒有進行中的同步");
      return;
    }
    this.stopRequestedByUser = true;
    if (this.activeSyncService.requestStop()) {
      new Notice("同步備份：正在停止同步，目前檔案處理完即停，後續動作（包含刪除）不再執行");
      this.log("使用者要求停止同步");
    }
  }

  /**
   * Stable per-device ID used to name this device's sync manifest.
   * Stored in localStorage (never synced) so copying the vault or its
   * settings to another device does not clone the identity; the
   * settings copy is only a fallback where localStorage is unavailable.
   */
  getDeviceId(): string {
    const key = "sync-save-device-id";
    try {
      const stored = window.localStorage.getItem(key);
      if (stored) return stored;
      const generated = `d${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
      window.localStorage.setItem(key, generated);
      return generated;
    } catch {
      if (!this.settings.deviceId) {
        this.settings.deviceId = `d${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
        void this.saveSettings();
      }
      return this.settings.deviceId;
    }
  }

  private confirmSyncMode(): Promise<boolean> {
    const modeInfo: Record<string, { label: string; desc: string; danger?: string }> = {
      "bidirectional": {
        label: "雙向同步（預設）",
        desc: "自動比對本機與雲端的最新異動，將兩端檔案同步至最新狀態。不傳播刪除。",
      },
      "upload-only": {
        label: "增量推送",
        desc: "將本機的新增或修改單向同步上傳到雲端，不下載雲端的變更。",
      },
      "download-only": {
        label: "增量拉取（單向回復）",
        desc: "將雲端檔案單向同步下載並覆蓋至本機，不發送本機的任何修改。",
        danger: "⚠️ 本機較新的修改會被雲端版本覆蓋。",
      },
      "local-cleanup": {
        label: "整理本地資料庫（僅本機）",
        desc: "掃描本地 Vault，以檔名找出重複檔案，將根目錄檔案移至本機回收桶，不連線雲端。",
        danger: "⚠️ 本機檔案會被移至回收桶。",
      },
      "upload-delete": {
        label: "增量推送帶刪除",
        desc: "鏡像：雲端跟本機完全一致。",
        danger: "⚠️ 本機沒有的雲端檔案一律移入雲端垃圾桶，包含其他裝置上傳的檔案。",
      },
      "download-delete": {
        label: "增量拉取帶刪除",
        desc: "鏡像：本機跟雲端完全一致。",
        danger: "⚠️ 雲端沒有的本機檔案一律移入本機垃圾桶。",
      },
    };
    const info = modeInfo[this.settings.syncMode] || modeInfo["bidirectional"];
    return new Promise((resolve) => {
      const modal = new Modal(this.app);
      modal.titleEl.setText("確認同步模式");
      modal.contentEl.createEl("p", { text: `目前的同步模式：${info.label}` });
      modal.contentEl.createEl("p", { text: info.desc });
      if (info.danger) {
        const dangerEl = modal.contentEl.createEl("p", { text: info.danger });
        dangerEl.style.color = "var(--text-error)";
        dangerEl.style.fontWeight = "bold";
      }
      const buttonRow = modal.contentEl.createDiv();
      buttonRow.style.display = "flex";
      buttonRow.style.gap = "8px";
      buttonRow.style.justifyContent = "flex-end";
      buttonRow.style.marginTop = "12px";
      let settled = false;
      const finish = (result: boolean) => {
        if (settled) return;
        settled = true;
        modal.close();
        resolve(result);
      };
      const cancelButton = buttonRow.createEl("button", { text: "取消" });
      cancelButton.addEventListener("click", () => finish(false));
      const confirmButton = buttonRow.createEl("button", { text: "確認同步", cls: "mod-cta" });
      confirmButton.addEventListener("click", () => finish(true));
      modal.onClose = () => {
        if (!settled) {
          settled = true;
          resolve(false);
        }
      };
      modal.open();
    });
  }

  async manualSync(options?: { skipConfirm?: boolean }): Promise<void> {
    if (this.isCurrentlySyncing) {
      new Notice("同步目前正在進行中，請稍候...");
      return;
    }

    if (this.settings.confirmSyncModeBeforeSync && !options?.skipConfirm) {
      const confirmed = await this.confirmSyncMode();
      if (!confirmed) return;
    }

    const enabled = this.settings.enabledProviders;
    if (this.settings.syncMode === "local-cleanup") {
      this.isCurrentlySyncing = true;
      this.stopRequestedByUser = false;
      const encryption = new Encryption(this.settings.encryptionPassword);
      try {
        const syncService = new SyncService(this.app.vault, {
          provider: undefined as any,
          encryption,
          vaultName: this.app.vault.getName(),
          syncOnSave: this.settings.syncOnSave,
          syncInterval: this.settings.syncInterval,
          skipHidden: this.settings.skipHidden,
          skipPaths: this.settings.skipPaths,
          conflictStrategy: this.settings.conflictStrategy as any,
          syncConfig: this.settings.syncConfig,
          syncMode: "local-cleanup",
          localDeleteDestination: this.settings.localDeleteDestination,
          largeChangeThreshold: this.settings.largeChangeThreshold,
          trashRetentionDays: this.settings.trashRetentionDays,
          deviceId: this.getDeviceId(),
        });
        syncService.on((event: SyncEvent) => this.handleSyncEvent({
          ...event,
          message: `[LOCAL] ${event.message}`,
          providerId: "local",
        }));
        this.activeSyncService = syncService;
        await syncService.sync();
      } finally {
        this.activeSyncService = null;
        this.isCurrentlySyncing = false;
      }
      return;
    }
    if (!enabled || enabled.length === 0) {
      new Notice("同步備份：尚未啟用任何雲端服務");
      return;
    }

    this.isCurrentlySyncing = true;
    this.stopRequestedByUser = false;
    const encryption = new Encryption(this.settings.encryptionPassword);

    try {
      for (const providerId of enabled) {
        const provider = this.getProvider(providerId);
        if (!provider) continue;

        // 建立每個雲端的獨立 SyncService
        const syncService = new SyncService(this.app.vault, {
          provider,
          encryption,
          vaultName: this.app.vault.getName(),
          syncOnSave: this.settings.syncOnSave,
          syncInterval: this.settings.syncInterval,
          skipHidden: this.settings.skipHidden,
          skipPaths: this.settings.skipPaths,
          conflictStrategy: this.settings.conflictStrategy as any,
          syncConfig: this.settings.syncConfig,
          syncMode: this.settings.syncMode as any,
          localDeleteDestination: this.settings.localDeleteDestination,
          largeChangeThreshold: this.settings.largeChangeThreshold,
          trashRetentionDays: this.settings.trashRetentionDays,
          deviceId: this.getDeviceId(),
        });

        // 綁定狀態監聽，在日誌中標註當前是哪個雲端
        syncService.on((event: SyncEvent) => {
          const modifiedEvent = {
            ...event,
            message: `[${providerId.toUpperCase()}] ${event.message}`,
            providerId: providerId
          };
          this.handleSyncEvent(modifiedEvent);
        });

        this.log(`開始同步雲端：${providerId.toUpperCase()}`);
        this.activeSyncService = syncService;
        await syncService.sync();
        this.activeSyncService = null;
        if (this.stopRequestedByUser) break;
      }
    } catch (e) {
      this.log(`多雲端同步發生非預期錯誤: ${e}`);
    } finally {
      this.activeSyncService = null;
      this.isCurrentlySyncing = false;
    }
  }

  async testConnection(): Promise<void> {
    const provider = this.getProvider();
    if (!provider) {
      new Notice("同步備份：尚未選擇雲端服務");
      return;
    }

    this.syncStatusBar.setSyncing();
    const result = await provider.testConnection();

    if (result.success) {
      this.syncStatusBar.setSuccess("已連線");
      new Notice(`同步備份：${result.message}`);

      // 儲存帳號名稱
      const active = this.settings.activeProvider;
      if (active) {
        const cleanMsg = result.message.replace("Connected as ", "").replace("已連線為 ", "").replace("Connected to ", "");
        (this.settings as any)[active].accountName = cleanMsg;
        await this.saveSettings();

        // 重新整理 UI
        const setting = (this.app as any).setting;
        if (setting && setting.activeTab && setting.activeTab.id === this.manifest.id) {
          setting.activeTab.display();
        }
      }
    } else {
      this.syncStatusBar.setError("連線失敗");
      new Notice(`同步備份：${result.message}`);
    }

    this.log(`連線測試：${result.message}`);
  }

  restartAutoSync(): void {
    if (this.settings.syncInterval > 0) {
      this.registerInterval(
        window.setInterval(() => {
          this.manualSync({ skipConfirm: true });
        }, this.settings.syncInterval * 60 * 1000)
      );
    }
  }

  private trashCleanupTimer: number | null = null;

  async cleanupTrashNow(): Promise<void> {
    if (this.isCurrentlySyncing) {
      new Notice("同步正在進行中，請稍後再試");
      return;
    }

    const enabled = this.settings.enabledProviders;
    if (!enabled || enabled.length === 0) {
      new Notice("同步備份：尚未啟用任何雲端服務");
      return;
    }

    this.isCurrentlySyncing = true;
    const encryption = new Encryption(this.settings.encryptionPassword);

    try {
      for (const providerId of enabled) {
        const provider = this.getProvider(providerId);
        if (!provider) continue;

        const syncService = new SyncService(this.app.vault, {
          provider,
          encryption,
          vaultName: this.app.vault.getName(),
          syncOnSave: this.settings.syncOnSave,
          syncInterval: this.settings.syncInterval,
          skipHidden: this.settings.skipHidden,
          skipPaths: this.settings.skipPaths,
          conflictStrategy: this.settings.conflictStrategy as any,
          syncConfig: this.settings.syncConfig,
          syncMode: this.settings.syncMode as any,
          localDeleteDestination: this.settings.localDeleteDestination,
          largeChangeThreshold: this.settings.largeChangeThreshold,
          trashRetentionDays: this.settings.trashRetentionDays,
          deviceId: this.getDeviceId(),
        });

        syncService.on((event: SyncEvent) => {
          const modifiedEvent = {
            ...event,
            message: `[${providerId.toUpperCase()}] ${event.message}`,
            providerId,
          };
          this.handleSyncEvent(modifiedEvent);
        });

        this.log(`開始清除雲端垃圾桶：${providerId.toUpperCase()}`);
        await syncService.cleanupTrash();
      }
      new Notice("同步備份：垃圾桶清除完成");
    } catch (e) {
      this.log(`清除垃圾桶發生非預期錯誤: ${e}`);
    } finally {
      this.isCurrentlySyncing = false;
    }
  }

  async scanConflictCopies(): Promise<void> {
    const paths = await SyncService.findConflictCopies(this.app.vault);
    this.pendingConflictCopyPaths = paths;

    if (paths.length === 0) {
      new Notice("同步備份：沒有找到衝突副本");
      return;
    }

    const scanModal = new Modal(this.app);
    scanModal.titleEl.setText(`找到 ${paths.length} 個衝突副本`);
    const list = scanModal.contentEl.createEl("ul");
    for (const path of paths) list.createEl("li", { text: path });
    const confirmButton = scanModal.contentEl.createEl("button", {
      cls: "mod-cta",
      text: "刪除列出的衝突副本",
    });
    confirmButton.addEventListener("click", () => {
      scanModal.close();
      this.confirmConflictCopyDeletion(paths);
    });
    scanModal.open();
  }

  private confirmConflictCopyDeletion(paths: string[]): void {
    const confirmationModal = new Modal(this.app);
    confirmationModal.titleEl.setText("確認刪除衝突副本");
    confirmationModal.contentEl.createEl("p", {
      text: `將刪除下列 ${paths.length} 個檔案到本機垃圾桶。此清單必須與剛才的掃描結果一致。`,
    });
    const confirmButton = confirmationModal.contentEl.createEl("button", {
      cls: "mod-warning",
      text: "確認刪除",
    });
    confirmButton.addEventListener("click", async () => {
      try {
        await this.deleteScannedConflictCopies(paths);
        confirmationModal.close();
        new Notice(`同步備份：已將 ${paths.length} 個衝突副本移至垃圾桶`);
      } catch (error) {
        new Notice(`同步備份：無法刪除衝突副本（${error instanceof Error ? error.message : String(error)}）`);
      }
    });
    confirmationModal.open();
  }

  async deleteScannedConflictCopies(paths: string[]): Promise<void> {
    if (!this.pendingConflictCopyPaths || paths.length !== this.pendingConflictCopyPaths.length ||
      paths.some((path, index) => path !== this.pendingConflictCopyPaths![index])) {
      throw new Error("conflict copies must match the immediately preceding scan");
    }

    for (const path of paths) {
      if (this.settings.localDeleteDestination === "obsidian-trash") {
        await this.app.vault.adapter.trashLocal(path);
      } else {
        await this.app.vault.adapter.trashSystem(path);
      }
    }
    this.pendingConflictCopyPaths = null;
  }

  restartTrashCleanupTimer(): void {
    if (this.trashCleanupTimer !== null) {
      window.clearInterval(this.trashCleanupTimer);
      this.trashCleanupTimer = null;
    }
    if (this.settings.trashCleanupIntervalHours > 0) {
      this.trashCleanupTimer = window.setInterval(() => {
        this.cleanupTrashNow();
      }, this.settings.trashCleanupIntervalHours * 60 * 60 * 1000);
    }
  }

  private handleSyncEvent(event: SyncEvent): void {
    const providerName = event.providerId ? event.providerId.toUpperCase() : "";
    switch (event.type) {
      case "sync-start":
        this.syncStatusBar.setSyncing(undefined, providerName);
        this.ribbonIcon.addClass("syncing");
        this.log("同步開始");
        break;

      case "sync-progress":
        this.syncStatusBar.setSyncing(event.progress, providerName);
        break;

      case "sync-file":
        this.syncStatusBar.setSyncing(event.progress, providerName);
        this.log(event.message);
        break;

      case "sync-complete":
        this.settings.lastSuccessSyncTime = Date.now();
        this.saveSettings();
        this.syncStatusBar.setSuccess(providerName ? `[${providerName}] 同步完成` : "同步完成");
        this.ribbonIcon.removeClass("syncing");
        new Notice(`同步備份：${providerName ? `[${providerName}] ` : ""}同步完成`);
        this.log(`${providerName ? `[${providerName}] ` : ""}同步成功完成`);
        break;

      case "sync-error":
        this.syncStatusBar.setError(providerName ? `[${providerName}] 錯誤` : "錯誤");
        this.ribbonIcon.removeClass("syncing");
        new Notice(`同步備份：${event.message}`);
        this.log(event.message);
        break;

      case "sync-summary": {
        const summary = event.summary;
        if (!summary) break;
        const prefix = providerName ? `[${providerName}] ` : "";
        const message = `同步資訊：${prefix}同步數量 ${summary.total}，成功 ${summary.success}，失敗 ${summary.failed}，丟入回收桶 ${summary.trashed}`;
        this.lastSyncSummary = { time: Date.now(), provider: providerName, total: summary.total, success: summary.success, failed: summary.failed, trashed: summary.trashed };
        new Notice(message);
        this.log(message);
        this.settingsTab?.refreshSyncHistory();
        break;
      }
    }
  }

  private log(message: string): void {
    this.syncLog.push({
      type: message.startsWith("同步成功") || message.startsWith("同步完成") ? "sync-complete" : message.startsWith("同步開始") ? "sync-start" : message.startsWith("同步失敗") || message.startsWith("連線測試") ? "sync-error" : "sync-file",
      message,
      timestamp: Date.now(),
    });

    if (this.syncLog.length > 200) {
      this.syncLog = this.syncLog.slice(-100);
    }
  }

  async loadSettings(): Promise<void> {
    const data = await this.loadData() || {};
    this.settings = {
      ...DEFAULT_SETTINGS,
      ...data,
      s3: { ...DEFAULT_SETTINGS.s3, ...data.s3 },
      webdav: { ...DEFAULT_SETTINGS.webdav, ...data.webdav },
      dropbox: { ...DEFAULT_SETTINGS.dropbox, ...data.dropbox },
      onedrive: { ...DEFAULT_SETTINGS.onedrive, ...data.onedrive },
      googledrive: { ...DEFAULT_SETTINGS.googledrive, ...data.googledrive },
      box: { ...DEFAULT_SETTINGS.box, ...data.box },
    };

    // 遷移舊的 WebDAV 設定到多帳號列表
    if (this.settings.webdav.url && this.settings.webdav.accounts.length === 0) {
      const legacyAccount = {
        id: "default",
        name: "預設帳號",
        url: this.settings.webdav.url,
        username: this.settings.webdav.username,
        password: this.settings.webdav.password,
        path: this.settings.webdav.path || "SyncSaveObsidian"
      };
      this.settings.webdav.accounts.push(legacyAccount);
      this.settings.webdav.activeAccountId = "default";
    }

    // 將已儲存的舊預設路徑 "SyncSave" 遷移至新預設值 "SyncSaveObsidian"
    if (this.settings.webdav.path === "SyncSave") {
      this.settings.webdav.path = "SyncSaveObsidian";
    }
    for (const acct of this.settings.webdav.accounts) {
      if (acct.path === "SyncSave") {
        acct.path = "SyncSaveObsidian";
      }
    }

    if (this.settings.syncMode === "sync-delete") {
      this.settings.syncMode = "upload-delete";
    }

    // 遷移設定：如果沒有自訂 Box 金鑰，預設強制切換為「一鍵連結」
    if (!this.settings.box.clientId && !this.settings.box.clientSecret) {
      this.settings.box.authType = "one_click";
    }
  }

  async saveSettings(): Promise<void> {
    await this.saveData(this.settings);
  }
}
