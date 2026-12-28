# Sync Save

> 美觀、可靠的 Obsidian 雲端同步外掛
>
> [English version（英文版）](README.en.md)

Sync Save 是 Obsidian 第三方同步外掛，將筆記庫（Vault）同步到你自己的雲端儲存：S3 相容服務、WebDAV、Dropbox、OneDrive、Google Drive 與 Box。可同時啟用多個雲端服務依序同步，並內建衝突處理、大量變更保護、雲端垃圾桶與端到端加密。

- 外掛 ID：`sync-save`
- 最低 Obsidian 版本：0.15.0（`minAppVersion`）
- 桌面與行動裝置皆可使用（`isDesktopOnly: false`）
- 授權：MIT

## 功能總覽

| 類別 | 功能 |
|---|---|
| 雲端服務 | S3 相容（AWS S3、Cloudflare R2、Backblaze B2、MinIO 等）、WebDAV（Nextcloud、Synology、InfiniCLOUD 等，支援多帳號）、Dropbox、OneDrive、Google Drive、Box |
| 多雲端 | 可同時啟用多個服務，一次同步依序執行，各服務分別回報結果 |
| 同步模式 | 雙向同步、增量推送、增量拉取、增量推送帶刪除、增量拉取帶刪除、整理本地資料庫（僅本機） |
| 觸發方式 | 手動立即同步、儲存時同步、定時自動同步（間隔分鐘，0 = 停用） |
| 衝突處理 | 保留較新檔案、保留較大檔案、智慧衝突處理（保留勝方原件，敗方另存衝突副本）；可掃描並清理衝突副本 |
| 安全防護 | 大量變更保護門檻（預設 50%）、遠端刪除先進雲端垃圾桶 `.sync-trash/`、本機刪除可選系統／Obsidian 垃圾桶、寫入前驗證與原子替換 |
| 加密 | 端到端加密 AES-256-GCM（Web Crypto API，PBKDF2 600,000 次迭代衍生金鑰）；留空密碼即停用（明文儲存） |
| 介面 | 卡片式設定介面、服務選擇格、連線測試、狀態列即時進度與上次同步時間、同步記錄（可複製／匯出為筆記）、深色／淺色模式 |
| 指令 | 立即同步、停止同步、開啟同步設定、清除雲端垃圾桶；左側 Ribbon 圖示點擊同步、同步中再按一次停止 |

## 安裝

### 社群外掛市集（申請中）

在 Obsidian 社群外掛清單搜尋「Sync Save」。

### 手動安裝

1. 從本專案 Releases 下載最新版本。
2. 解壓縮到 `{vault}/.obsidian/plugins/sync-save/`。
3. 在 Obsidian 設定中啟用 Sync Save。

## 快速開始

1. 開啟 Sync Save 設定（指令「開啟同步設定」或設定頁）。
2. 在雲端服務格選擇要使用的服務，開啟「啟用此雲端同步」。
3. 填入該服務的憑證／連線資訊（見下節）。
4. 點「測試連線」確認可連通。
5. 點「立即同步」開始第一次同步。預設會先彈出確認對話框顯示目前同步模式，確認後才執行。

## 雲端服務設定

每個服務都有「啟用此雲端同步」開關；啟用的服務會在一次同步中依序執行。已連結的服務可隨時「中斷連結」，清除本機保存的金鑰／授權。

### S3 相容服務

適用 AWS S3、Cloudflare R2、Backblaze B2、MinIO 等 S3 相容儲存。欄位：

- **端點網址（Endpoint）**：服務的 S3 端點。
- **區域（Region）**：預設 `us-east-1`，依服務商填寫。
- **儲存桶（Bucket）**。
- **存取金鑰 ID（Access Key ID）** 與 **秘密存取金鑰（Secret Access Key）**。
- **前綴路徑（Prefix，選填）**：在儲存桶內再加一層路徑前綴。

### WebDAV（多帳號）

適用 Nextcloud、Synology、InfiniCLOUD 等 WebDAV 伺服器。可新增多個帳號並切換使用中的帳號；每個帳號欄位：

- **帳號別名**：方便識別的名稱。
- **伺服器網址**、**同步路徑**（預設 `SyncSaveObsidian`）。
- **使用者名稱**、**密碼**。

可刪除不再使用的帳號。舊版單一 WebDAV 設定會自動遷移為「預設帳號」。

### Dropbox

OAuth2 授權流程：

1. （選填）**自訂 Client ID**：留空使用預設金鑰，可能遇到用戶上限錯誤；填入自己的 Client ID 可突破用戶限制。
2. 點「1. 產生授權連結」，在瀏覽器登入並同意授權。
3. 回到設定頁，將授權碼（或整串跳轉網址）貼到「2. 授權碼」；若自動回彈成功會自動綁定。
4. 點「3. 啟用驗證」完成連結。
5. **使用應用程式資料夾**（預設開啟）：僅存取 Dropbox 中的 `SyncSaveObsidian` 應用程式資料夾；關閉則存取整個 Dropbox。

### OneDrive

OAuth2 授權流程同 Dropbox（產生授權連結 → 貼上授權碼 → 啟用驗證）。**使用應用程式資料夾**預設開啟，僅同步到 OneDrive 中的 `SyncSaveObsidian` 應用程式資料夾。

### Google Drive

授權流程：

1. （選填）**自訂 Client ID／Client Secret**：兩者都留空使用內建預設；若改用自己的 Google Cloud 專案，必須成對填寫，只填一個會提示錯誤。
2. 點「1. 產生授權連結」，在瀏覽器登入並同意授權。
3. 瀏覽器跳轉到 `http://localhost/?code=...` 後即使顯示無法連上網站也屬正常；複製整串網址或 `code=` 後方的代碼，貼到「2. 授權碼」。
4. 點「3. 啟用驗證」完成連結。

#### 如何申請自己的 Google Client ID／Secret

<details>
<summary><strong>申請步驟（點擊展開）</strong></summary>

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
6. 回到 Obsidian 的 **Sync Save → Google Drive** 設定，將 Client ID 與 Client Secret 成對填入，再依上方授權流程完成連結。

> 注意：External 專案若維持 Testing 狀態，refresh token 可能在 7 天後失效，需要重新授權。若要長期自用，可在 **Google Auth platform → Audience** 評估發布狀態；未驗證應用程式與 restricted scope 仍可能出現警告或使用者上限，公開提供他人使用前應先完成 Google 要求的驗證。授權畫面若出現未驗證警告，請先確認專案與帳號確實是自己的，再決定是否繼續。

</details>

#### 查詢先前建立的 Client ID

<details>
<summary><strong>查詢與 Secret 輪替（點擊展開）</strong></summary>

1. 用建立憑證時的同一個 Google 帳號登入 [Google Cloud Console](https://console.cloud.google.com/)。
2. 在上方專案選取器切換到建立憑證的專案。若找不到，先逐一檢查其他專案；憑證只會出現在它所屬的專案中。
3. 進入 **Google Auth platform → Clients（用戶端）**；舊介面則進入 **APIs & Services（API 和服務）→ Credentials（憑證）**，也可直接開啟[憑證頁](https://console.cloud.google.com/apis/credentials)。
4. 在 **OAuth 2.0 Client IDs** 清單中，依名稱與應用程式類型找到先前建立的 **Desktop app** 用戶端，點入詳細資料即可查看與複製 **Client ID**。
5. **Client Secret 無法查回完整內容**：建立後完整 Secret 不再顯示或下載。若當初沒有保存，請在該用戶端的 **Client secrets** 區以 **Add secret** 新增／輪替一組新 Secret，建立當下立即複製，更新 Sync Save 設定並重新授權；確認新 Secret 可用後，再停用或刪除舊 Secret。若介面沒有新增 Secret 的選項，請建立新的 Desktop app 用戶端，改用新的一對 Client ID／Secret 重新授權。

官方參考：

- [Google Drive API：啟用 API、設定同意畫面與建立桌面用戶端](https://developers.google.com/workspace/drive/api/quickstart/python)
- [OAuth 2.0 for Desktop Apps](https://developers.google.com/identity/protocols/oauth2/native-app)
- [Configure the OAuth consent screen and choose scopes](https://developers.google.com/workspace/guides/configure-oauth-consent)
- [Manage OAuth Clients（Client Secret 只在建立時顯示）](https://support.google.com/cloud/answer/15549257)
- [OAuth app state overview（Testing／External／驗證狀態）](https://developers.google.com/identity/protocols/oauth2/production-readiness/overview)

</details>

> **Google Drive 復原警告**：若舊版曾把檔案內容改成 `{}`，請先從既有備份或 Google Drive 版本記錄還原，再重新啟用雙向同步，否則損壞內容可能被同步到另一端。

### Box

- **一鍵連結（預設）**：透過授權中繼伺服器（Auth Helper）完成 OAuth 授權，不需自建伺服器；「授權中繼伺服器網址」選填，留空使用預設中繼。
- 也可使用自訂 Client ID／Client Secret 授權。
- 已連結後可「重新連結 Box 帳號」或「中斷 Box 連結」。

## 同步模式

請依需求刻意選擇同步方向：

| 模式 | 行為 |
|---|---|
| 雙向同步（預設） | 比對本機與雲端異動（修改時間、大小、雜湊），兩端同步至最新狀態；衝突時套用衝突處理策略 |
| 增量推送 | 只上傳本機新增／修改，不下載雲端變更。適合雲端備份庫 |
| 增量拉取 | 只下載雲端新增／修改覆蓋本機，不上傳本機修改。適合新裝置初始還原 |
| 增量推送帶刪除 | 本機為準的鏡像：本機已刪除的已同步檔案，雲端副本移入 `.sync-trash/<日期>/`；雲端多出的檔案也一律移入雲端垃圾桶（包含其他裝置上傳的檔案），請謹慎使用 |
| 增量拉取帶刪除 | 雲端為準的鏡像：雲端已刪除的已同步檔案，本機副本移入選定的本機垃圾桶；本機多出的檔案也一律移入 |
| 整理本地資料庫（僅本機） | 掃描本機 Vault 以檔名找重複：根目錄檔案視為雲端 `public/` 對應來源，子資料夾有同名檔時保留分類檔、根目錄檔移至本機垃圾桶。不連線雲端 |

補充規則：

- 遠端刪除永遠先移至 `.sync-trash/`，同步過程中不會直接永久刪除；保留天數到期後才可能清除。
- 雙向同步與兩種拉取模式下，新加入 `public/` 的檔案若與其他資料夾同名，保留分類檔，`public/` 副本移至本機垃圾桶，雲端副本移至 `.sync-trash/`，避免重複下載。
- 同步完成後，每個服務會回報總數、成功、失敗與移入垃圾桶的數量。

## 同步行為設定

| 設定 | 說明 | 預設 |
|---|---|---|
| 儲存時同步 | 每次檔案變更後自動同步 | 關閉 |
| 自動同步間隔（分鐘） | 定時同步；0 = 停用 | 0 |
| 同步前確認同步模式 | 手動同步前彈出對話框顯示目前模式（帶刪除模式特別警告），確認後才開始 | 開啟 |
| 在狀態列顯示上一次成功的同步 | 狀態列顯示上次成功同步時間 | 開啟 |
| 同步設定檔 | 同時同步 `.obsidian/` 設定檔案 | 關閉 |
| 跳過隱藏檔 | 忽略以 `.` 或 `_` 開頭的檔案 | 開啟 |
| 跳過路徑（正則表達式） | 排除符合規則的路徑，多個規則以逗號分隔，例：`*.tmp, archive/*` | 無 |
| 本機刪除目的地 | 系統垃圾桶或 Obsidian 垃圾桶 | 系統垃圾桶 |
| 遠端目錄設定 | 修改遠端基資料夾（實驗性質），確認後生效 | 預設目錄 |

## 衝突處理

雙向同步兩端都變更時，依策略處理：

- **保留較新檔案**（預設）：修改時間較新者勝。
- **保留較大檔案**：檔案較大者勝。
- **智慧衝突處理（Smart Conflict）**：勝方保留原檔名，敗方另存為 `檔名.conflict-<時間戳>.副檔名` 衝突副本，不遺失任一版本。同修改時間、同大小但雜湊不同時，也會產生衝突副本。

設定頁提供「掃描衝突副本」：列出 Vault 中的衝突副本，確認後可一次刪除。

## 安全防護

### 大量變更保護

預設門檻 50%，設定提供 0–100、每 10% 一格的預設值，也可自訂輸入 0–100。`0` = 關閉保護，`100` = 不限制。同步執行前，Sync Save 會比較「破壞性變更」與既有可比較路徑的比例（純新增檔案不計入）；超過門檻時不執行任何變更，狀態顯示規劃動作數量並明確回報「同步未執行」。

### 雲端垃圾桶

- 遠端刪除一律先移至 `.sync-trash/<日期>/`。
- **垃圾桶保留天數**：預設 30 天，超過後才永久清除。
- **垃圾桶清除間隔（小時）**：預設定時自動清除；0 = 停用自動清除。
- 可隨時「立即清除垃圾桶」，或使用指令「清除雲端垃圾桶」。

### 寫入驗證

下載與寫入會先驗證內容完整性，再以暫存檔原子替換，避免寫入失敗清空既有檔案。

## 端到端加密

- 在「加密設定」填入**加密密碼**即啟用；留空停用，檔案以明文儲存。
- 演算法：AES-256-GCM（Web Crypto API），金鑰以 PBKDF2（SHA-256，600,000 次迭代）由密碼衍生，每個檔案使用隨機 salt 與 IV。
- 加密在上傳前於本機完成，雲端只保存密文。**請妥善保存密碼**：遺失密碼將無法解密雲端檔案；所有裝置必須使用相同密碼才能互相同步。

## 操作與狀態

- **Ribbon 圖示**：點擊立即同步；同步中再按一次停止。
- **指令面板**：立即同步、停止同步、開啟同步設定、清除雲端垃圾桶。
- **狀態列**：同步中顯示 `[服務] 同步中 目前/總數` 與動畫指示；完成顯示已同步／上次同步時間，失敗顯示同步失敗；被大量變更保護阻擋時明確顯示未執行。
- **同步記錄**：設定頁下方顯示本次啟動後的同步記錄（含時間戳），可「複製全部記錄」或「匯出記錄為筆記」。
- **連線測試**：每個服務可先「測試連線」再同步，結果有視覺回饋。

## 常見問題

- **授權後跳轉到 localhost 顯示無法連上網站？** 正常。複製整串網址或 `code=` 後方代碼，貼回設定頁的授權碼欄位再啟用驗證。
- **Dropbox 提示用戶上限錯誤？** 填入自訂 Client ID 改用自己的 Dropbox 應用程式。
- **Google 授權一段時間後失效？** 自訂專案若在 Testing 狀態，refresh token 可能 7 天失效，需重新授權；或評估發布專案狀態。
- **同步被擋下、顯示未執行？** 大量變更保護觸發。先確認變更是否符合預期，再調整門檻或分批同步；不要直接關閉保護硬闖。
- **衝突副本越來越多？** 改用保留較新／較大策略，或定期用「掃描衝突副本」清理。
- **想排除某些檔案？** 用「跳過路徑」正則規則，或開啟「跳過隱藏檔」；`.obsidian/` 設定預設不同步，需要時再開啟「同步設定檔」。

## 開發

```bash
git clone <repo>
cd sync-save-Obsidian
npm install
npm run dev     # 開發建置（watch）
npm run build   # 型別檢查 + 正式建置
npm test        # Vitest 測試
```

主要結構：`main.ts` 外掛進入點；`src/ui/` 設定與狀態列介面；`src/providers/` 各雲端服務（S3、WebDAV、Dropbox、OneDrive、Google Drive、Box）；`src/sync/` 同步引擎、規劃、加密與清理邏輯；`auth-helper/` Box 授權中繼（Vercel serverless）。

## 架構

```
sync-save-Obsidian/
├── main.ts                 # 外掛進入點
├── styles.css              # 介面樣式
├── src/
│   ├── ui/                 # SettingsTab 設定頁、SyncStatusBar 狀態列
│   ├── providers/          # S3、WebDAV、Dropbox、OneDrive、Google Drive、Box
│   ├── sync/               # SyncService 同步引擎、SyncPlanner、Encryption、清理邏輯
│   └── utils/              # PKCE 等工具
├── auth-helper/            # Box 授權中繼（Vercel serverless）
├── manifest.json
├── package.json
├── tsconfig.json
└── esbuild.config.mjs
```

## 授權

MIT
