# Sync Save

> Beautiful, reliable cloud sync for Obsidian

Sync Save bridges your Obsidian vault with any cloud storage — S3-compatible services, WebDAV servers, Dropbox, and OneDrive. Designed with a polished interface that feels native to Obsidian.

## Features

**Multiple Cloud Services**
- S3-Compatible (AWS S3, Cloudflare R2, Backblaze B2, MinIO)
- WebDAV (NextCloud, Synology, InfiniCLOUD)
- Dropbox (App Folder mode)
- OneDrive (App Folder mode)

**Sync Capabilities**
- Manual one-click sync from ribbon or command palette
- Scheduled auto sync (configurable interval)
- Sync on save (triggered per file change)
- End-to-end encryption (AES-256-GCM via Web Crypto API)
- Smart conflict detection

**Design Highlights**
- Card-based settings UI with service provider grid
- Real-time sync status in the status bar
- Animated sync indicators (pulsing dot, spinning ribbon)
- Connection testing with visual feedback
- Session sync log with timestamps
- Full dark/light mode support

## Installation

### From Obsidian Community Plugins (pending)

Search for "Sync Save" in the community plugin list.

### Manual Installation

1. Download the latest release from Releases
2. Extract to `{vault}/.obsidian/plugins/sync-save/`
3. Enable the plugin in Obsidian settings

## Usage

1. Open Sync Save settings
2. Select a cloud provider from the grid
3. Enter your credentials and connection details
4. Click "Test" to verify the connection
5. Click "Sync Now" to begin syncing

### Google Drive 自訂 Client ID／Secret（選填）

Google Drive 的自訂 Client ID 與 Client Secret 可以留空使用內建預設；若要改用自己的 Google Cloud 專案，兩者必須成對填寫。申請與查詢方法如下，預設摺疊，點擊標題才展開：

<details>
<summary><strong>如何申請 Google Client ID／Secret，以及查詢先前建立的 ID</strong></summary>

#### 一、申請新的 Client ID／Secret

1. 開啟 [Google Cloud Console](https://console.cloud.google.com/)，在上方專案選取器建立新專案，或選取要使用的既有專案。之後查詢憑證時，也必須切回同一個 Google 帳號與同一個專案。
2. 啟用 Google Drive API：進入 **APIs & Services（API 和服務）→ Library（程式庫）**，搜尋 **Google Drive API**，點選 **Enable（啟用）**。
3. 設定 Google Auth platform（舊介面稱 OAuth consent screen／OAuth 同意畫面）：
   - **Branding（品牌）**：填寫應用程式名稱與使用者支援電子郵件。
   - **Audience（目標對象）**：個人 Google 帳號選 **External（外部）**；只有 Google Workspace 組織內部使用時才選 **Internal（內部）**。
   - 若 External 專案仍在 **Testing（測試）** 狀態，到 **Audience → Test users（測試使用者）** 加入實際要授權的 Google 帳號；未加入的帳號無法完成授權。
   - **Data Access（資料存取）→ Add or Remove Scopes（新增或移除範圍）**：加入 Sync Save 授權時使用的範圍 `https://www.googleapis.com/auth/drive`。此範圍可檢視與管理 Drive 中的全部檔案，屬於 Google 的 restricted scope，請只授權給自己建立、自己信任的專案。
4. 建立 OAuth 用戶端：進入 **Google Auth platform → Clients（用戶端）→ Create Client（建立用戶端）**（舊介面：**APIs & Services → Credentials（憑證）→ Create Credentials → OAuth client ID**）。
   - **Application type（應用程式類型）**選 **Desktop app（桌面應用程式）**，不要選 Web application、Android 或 iOS。Sync Save 是本機 Obsidian 外掛，授權後會回到 `http://localhost`，與桌面應用程式的 loopback 流程相符。
   - **Name（名稱）**可填 `Sync Save Obsidian`，此名稱只顯示在 Google Cloud Console。
   - 點選 **Create（建立）**。
5. 建立完成時，立即複製 **Client ID** 與 **Client Secret**，或下載 JSON 並妥善保存。Google 現在只在建立當下顯示／開放下載完整 Client Secret，關閉視窗後不能再查看完整內容；不要把 Secret 貼到 GitHub、Issue、截圖或公開文件。
6. 回到 Obsidian 的 **Sync Save → Google Drive** 設定，將 Client ID 與 Client Secret 成對填入，再依序點選 **1. 產生授權連結**、在瀏覽器登入並同意授權。瀏覽器跳轉到 `http://localhost/?code=...` 後即使顯示無法連上網站也屬正常；複製整串網址或 `code=` 後方的代碼，貼回 **2. 授權碼**，再點選 **3. 啟用驗證**。

> 注意：External 專案若維持 Testing 狀態，refresh token 可能在 7 天後失效，需要重新授權。若要長期自用，可在 **Google Auth platform → Audience** 評估發布狀態；未驗證應用程式與 restricted scope 仍可能出現警告或使用者上限，公開提供他人使用前應先完成 Google 要求的驗證。授權畫面若出現未驗證警告，請先確認專案與帳號確實是自己的，再決定是否繼續。

#### 二、查詢先前建立的 Client ID

1. 用建立憑證時的同一個 Google 帳號登入 [Google Cloud Console](https://console.cloud.google.com/)。
2. 在上方專案選取器切換到建立憑證的專案。若找不到，先逐一檢查其他專案；憑證只會出現在它所屬的專案中。
3. 進入 **Google Auth platform → Clients（用戶端）**；舊介面則進入 **APIs & Services（API 和服務）→ Credentials（憑證）**，也可直接開啟 [憑證頁](https://console.cloud.google.com/apis/credentials)。
4. 在 **OAuth 2.0 Client IDs** 清單中，依名稱與應用程式類型找到先前建立的 **Desktop app** 用戶端，點入詳細資料即可查看與複製 **Client ID**。
5. **Client Secret 無法用同樣方法查回完整內容**：建立後完整 Secret 不再顯示或下載。若當初沒有保存，請在該用戶端的 **Client secrets** 區新增／輪替一組新 Secret，建立當下立即複製，更新 Sync Save 設定並重新授權；確認新 Secret 可用後，再停用或刪除舊 Secret。若介面沒有新增 Secret 的選項，請建立新的 Desktop app 用戶端，改用新的一對 Client ID／Secret 重新授權。

#### 官方參考

- [Google Drive API：啟用 API、設定同意畫面與建立桌面用戶端](https://developers.google.com/workspace/drive/api/quickstart/python)
- [OAuth 2.0 for Desktop Apps](https://developers.google.com/identity/protocols/oauth2/native-app)
- [Configure the OAuth consent screen and choose scopes](https://developers.google.com/workspace/guides/configure-oauth-consent)
- [Manage OAuth Clients（Client Secret 只在建立時顯示）](https://support.google.com/cloud/answer/15549257)
- [OAuth app state overview（Testing／External／驗證狀態）](https://developers.google.com/identity/protocols/oauth2/production-readiness/overview)

</details>

## Configuration

| Setting | Description |
|---------|-------------|
| Sync on Save | Automatically sync when any file changes |
| Sync Config Files | Include `.obsidian/` configuration |
| Skip Hidden Files | Ignore files starting with `.` or `_` |
| Auto Sync Interval | Periodic sync in minutes (0 = disabled) |
| Skip Paths | Regex patterns for files to exclude |
| Conflict Strategy | How to handle file conflicts |
| Encryption Password | End-to-end encryption passphrase |

## Sync directions, safety, and recovery

Choose a sync direction deliberately:

- **Bidirectional** compares local and cloud changes and applies the selected conflict strategy when both changed.
- **Upload-only** sends local additions and edits to the cloud, without downloading cloud changes.
- **Download-only** pulls cloud additions and edits to the vault, without uploading local changes.
- **Upload-delete** pushes local additions and edits; a remote file that was previously synced and is now deleted locally is moved to the remote `.sync-trash/<date>/` folder.
- **Download-delete** pulls cloud additions and edits; a local file that was previously synced and is now deleted in the cloud is moved to the selected local system or Obsidian trash.
- **Local database cleanup** scans every file in the local vault by filename, treats files directly in the vault root as the cloud `public/` source, preserves files in subfolders, and moves duplicate root files to the selected local trash without contacting the cloud.

Remote deletions are never permanently deleted during sync: they always move to `.sync-trash/` first. The retention setting controls when old files in that folder may later be removed.

When a newly added file directly under `public/` has the same filename as a file in another folder, bidirectional sync and both download modes preserve the categorized file and move the `public/` copy to the configured local trash. The cloud copy is moved to `.sync-trash/`. Each provider also reports the total, successful, failed, and trashed operation counts after a sync.

Large-change protection is enabled by default at 50%. The settings UI provides presets from `0` to `100` in 10-point steps, plus a custom value. `0` disables protection and `100` allows any percentage. Before any sync mutation, Sync Save compares destructive changes with existing comparable paths; newly added files do not count. If the percentage is greater than the configured threshold, the status shows the planned action count and then clearly reports `同步未執行` without changing local or cloud files. During execution, the status bar shows `[PROVIDER] 同步中 current/total`, and each provider reports its own completion or blocked result.

### Google Drive recovery warning

If an earlier Google Drive version changed any file contents to `{}`, restore those files from an existing backup or Google Drive version history **before** re-enabling bidirectional sync. Bidirectional sync can otherwise propagate the damaged content to the other side.

## Development

```bash
git clone <repo>
cd sync-save
npm install
npm run dev
```

## Architecture

```
sync-save/
├── main.ts                 # Plugin entry point
├── styles.css              # Design system and UI styles
├── src/
│   ├── ui/
│   │   ├── SettingsTab.ts  # Settings panel UI
│   │   └── SyncStatusBar.ts# Status bar indicator
│   ├── providers/
│   │   ├── S3Provider.ts   # S3-compatible storage
│   │   ├── WebDAVProvider.ts # WebDAV protocol
│   │   ├── DropboxProvider.ts # Dropbox API
│   │   └── OneDriveProvider.ts # Microsoft Graph
│   └── sync/
│       ├── SyncService.ts  # Core sync engine
│       ├── CloudProvider.ts# Abstract provider interface
│       └── Encryption.ts   # AES-256-GCM encryption
├── manifest.json
├── package.json
├── tsconfig.json
└── esbuild.config.mjs
```

## License

MIT
