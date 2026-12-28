# Sync Save

> Beautiful, reliable cloud sync for Obsidian
>
> [繁體中文版（Traditional Chinese）](README.md)

Sync Save is a third-party Obsidian sync plugin that syncs your vault to your own cloud storage: S3-compatible services, WebDAV, Dropbox, OneDrive, Google Drive, and Box. Multiple providers can be enabled and synced in sequence, with built-in conflict handling, large-change protection, a cloud trash folder, and end-to-end encryption.

- Plugin ID: `sync-save`
- Minimum Obsidian version: 0.15.0 (`minAppVersion`)
- Works on desktop and mobile (`isDesktopOnly: false`)
- License: MIT

## Feature Overview

| Category | Features |
|---|---|
| Cloud services | S3-compatible (AWS S3, Cloudflare R2, Backblaze B2, MinIO, …), WebDAV (Nextcloud, Synology, InfiniCLOUD, …, multiple accounts), Dropbox, OneDrive, Google Drive, Box |
| Multiple providers | Enable several services at once; one sync run processes them in sequence and reports each result separately |
| Sync modes | Bidirectional, upload-only, download-only, upload-delete, download-delete, local database cleanup (local only) |
| Triggers | Manual sync, sync on save, scheduled auto sync (interval in minutes, 0 = disabled) |
| Conflict handling | Keep newer file, keep larger file, or smart conflict handling (winner keeps the original name, loser is saved as a conflict copy); scan and clean up conflict copies |
| Safety | Large-change protection threshold (default 50%), remote deletions go to the cloud trash `.sync-trash/` first, local deletions can go to the system or Obsidian trash, verified writes with atomic replacement |
| Encryption | End-to-end AES-256-GCM (Web Crypto API, key derived with PBKDF2 at 600,000 iterations); empty password disables it (plaintext) |
| Interface | Card-based settings UI with provider grid, connection testing, real-time status bar progress and last-sync time, session sync log (copy or export as a note), dark/light mode |
| Commands | Sync now, stop sync, open sync settings, clean cloud trash; click the ribbon icon to sync, click again while syncing to stop |

## Installation

### Community Plugins (pending)

Search for "Sync Save" in the Obsidian community plugin list.

### Manual Installation

1. Download the latest release from this project's Releases.
2. Extract it to `{vault}/.obsidian/plugins/sync-save/`.
3. Enable Sync Save in Obsidian settings.

## Quick Start

1. Open the Sync Save settings (command "Open sync settings" or the settings page).
2. Pick a provider from the grid and turn on "Enable this cloud sync".
3. Enter that provider's credentials / connection details (see below).
4. Click "Test connection" to verify connectivity.
5. Click "Sync Now" for the first sync. By default a confirmation dialog shows the current sync mode first; sync starts only after you confirm.

## Cloud Provider Setup

Each provider has an "Enable this cloud sync" toggle; enabled providers run in sequence during one sync. A connected provider can be disconnected at any time, which clears the locally stored keys / authorization.

### S3-Compatible Storage

Works with AWS S3, Cloudflare R2, Backblaze B2, MinIO, and other S3-compatible storage. Fields:

- **Endpoint**: the service's S3 endpoint URL.
- **Region**: defaults to `us-east-1`; set it per your provider.
- **Bucket**.
- **Access Key ID** and **Secret Access Key**.
- **Prefix (optional)**: an extra path prefix inside the bucket.

### WebDAV (Multiple Accounts)

Works with Nextcloud, Synology, InfiniCLOUD, and other WebDAV servers. You can add multiple accounts and switch the active one; each account has:

- **Account alias**: a display name for identification.
- **Server URL** and **sync path** (default `SyncSaveObsidian`).
- **Username** and **password**.

Unused accounts can be deleted. A legacy single WebDAV configuration is migrated automatically into a "default account".

### Dropbox

OAuth2 flow:

1. (Optional) **Custom Client ID**: leave empty to use the built-in key, which may hit a user-limit error; entering your own Client ID avoids that limit.
2. Click "1. Generate authorization link" and sign in / approve in the browser.
3. Paste the authorization code (or the full redirect URL) into "2. Authorization code"; if the automatic redirect succeeds, it binds automatically.
4. Click "3. Enable verification" to finish connecting.
5. **Use app folder** (on by default): only access the `SyncSaveObsidian` app folder in Dropbox; turn it off to access the full Dropbox.

### OneDrive

The OAuth2 flow is the same as Dropbox (generate link → paste code → enable verification). **Use app folder** is on by default, syncing only to the `SyncSaveObsidian` app folder in OneDrive.

### Google Drive

Authorization flow:

1. (Optional) **Custom Client ID / Client Secret**: leave both empty to use the built-in defaults; to use your own Google Cloud project, fill in both as a pair — filling only one shows an error.
2. Click "1. Generate authorization link" and sign in / approve in the browser.
3. After the browser redirects to `http://localhost/?code=...`, a "site can't be reached" page is normal; copy the full URL or the code after `code=` and paste it into "2. Authorization code".
4. Click "3. Enable verification" to finish connecting.

#### How to Apply for Your Own Google Client ID / Secret

<details>
<summary><strong>Application steps (click to expand)</strong></summary>

1. Open the [Google Cloud Console](https://console.cloud.google.com/) and create a new project in the project picker, or select an existing one. When looking up credentials later, you must switch back to the same Google account and the same project.
2. Enable the Google Drive API: go to **APIs & Services → Library**, search for **Google Drive API**, and click **Enable**.
3. Configure the Google Auth platform (called the OAuth consent screen in the old UI):
   - **Branding**: enter an app name and a user support email.
   - **Audience**: choose **External** for a personal Google account; choose **Internal** only for use inside a Google Workspace organization.
   - If an External project is still in **Testing** status, add the Google account you will authorize under **Audience → Test users**; accounts not listed cannot complete authorization.
   - **Data Access → Add or Remove Scopes**: add the scope Sync Save requests, `https://www.googleapis.com/auth/drive`. This scope can view and manage all files in Drive and is a Google restricted scope — only grant it to a project you created and trust.
4. Create the OAuth client: go to **Google Auth platform → Clients → Create Client** (old UI: **APIs & Services → Credentials → Create Credentials → OAuth client ID**).
   - Set **Application type** to **Desktop app** — not Web application, Android, or iOS. Sync Save is a local Obsidian plugin and returns to `http://localhost` after authorization, matching the desktop loopback flow.
   - **Name** can be `Sync Save Obsidian`; it is only shown in the Google Cloud Console.
   - Click **Create**.
5. Immediately copy the **Client ID** and **Client Secret**, or download the JSON and store it safely. Google now shows / allows downloading the full Client Secret only at creation time; after closing the dialog it cannot be viewed again. Never paste the secret into GitHub, issues, screenshots, or public documents.
6. Back in Obsidian under **Sync Save → Google Drive**, enter the Client ID and Client Secret as a pair, then complete the authorization flow above.

> Note: if an External project stays in Testing status, the refresh token may expire after 7 days and require re-authorization. For long-term personal use, review the publishing status under **Google Auth platform → Audience**; unverified apps and restricted scopes may still show warnings or user caps, and offering the app to others requires completing Google's verification first. If an unverified-app warning appears, confirm the project and account are really yours before continuing.

</details>

#### Looking Up a Previously Created Client ID

<details>
<summary><strong>Lookup and secret rotation (click to expand)</strong></summary>

1. Sign in to the [Google Cloud Console](https://console.cloud.google.com/) with the same Google account used to create the credentials.
2. Switch the project picker to the project where the credentials were created. If you can't find it, check your other projects one by one; credentials only appear in their own project.
3. Go to **Google Auth platform → Clients**; in the old UI, go to **APIs & Services → Credentials**, or open the [Credentials page](https://console.cloud.google.com/apis/credentials) directly.
4. In the **OAuth 2.0 Client IDs** list, find the **Desktop app** client by name and type, and open its details to view and copy the **Client ID**.
5. **The Client Secret cannot be looked up in full**: after creation the full secret is no longer shown or downloadable. If you didn't save it, use **Add secret** in that client's **Client secrets** section to create / rotate a new secret, copy it immediately, update the Sync Save settings, and re-authorize; once the new secret works, disable or delete the old one. If there is no add-secret option, create a new Desktop app client and re-authorize with the new Client ID / Secret pair.

Official references:

- [Google Drive API: enable the API, configure the consent screen, create a desktop client](https://developers.google.com/workspace/drive/api/quickstart/python)
- [OAuth 2.0 for Desktop Apps](https://developers.google.com/identity/protocols/oauth2/native-app)
- [Configure the OAuth consent screen and choose scopes](https://developers.google.com/workspace/guides/configure-oauth-consent)
- [Manage OAuth Clients (client secret shown only at creation)](https://support.google.com/cloud/answer/15549257)
- [OAuth app state overview (Testing / External / verification states)](https://developers.google.com/identity/protocols/oauth2/production-readiness/overview)

</details>

> **Google Drive recovery warning**: if an earlier version changed any file contents to `{}`, restore those files from an existing backup or Google Drive version history **before** re-enabling bidirectional sync, otherwise the damaged content can propagate to the other side.

### Box

- **One-click connect (default)**: OAuth authorization through an auth-helper relay server, no self-hosted server needed; the "Auth Helper URL" is optional and defaults to the built-in relay.
- A custom Client ID / Client Secret can also be used.
- Once connected, you can reconnect the Box account or disconnect it.

## Sync Modes

Choose a sync direction deliberately:

| Mode | Behavior |
|---|---|
| Bidirectional (default) | Compares local and cloud changes (mtime, size, hash) and brings both sides to the latest state; conflicts follow the conflict strategy |
| Upload-only | Uploads local additions/edits only, without downloading cloud changes. Good for a cloud backup vault |
| Download-only | Downloads cloud additions/edits over the local vault, without uploading local changes. Good for initial restore on a new device |
| Upload-delete | Local-wins mirror: previously synced files deleted locally are moved to the remote `.sync-trash/<date>/`; extra cloud files are also moved to the cloud trash (including files uploaded from other devices) — use with care |
| Download-delete | Cloud-wins mirror: previously synced files deleted in the cloud are moved to the selected local trash; extra local files are moved there too |
| Local database cleanup (local only) | Scans the local vault by filename: root files are treated as the cloud `public/` source; when a subfolder has the same filename, the categorized file is kept and the root file moves to the local trash. No cloud connection |

Additional rules:

- Remote deletions always move to `.sync-trash/` first and are never permanently deleted during sync; they may be removed after the retention period.
- In bidirectional and both download modes, a newly added file directly under `public/` whose filename exists in another folder keeps the categorized file; the `public/` copy moves to the local trash and the cloud copy to `.sync-trash/`, avoiding repeat downloads.
- After a sync, each provider reports total, successful, failed, and trashed operation counts.

## Sync Behavior Settings

| Setting | Description | Default |
|---|---|---|
| Sync on save | Sync automatically after every file change | Off |
| Auto sync interval (minutes) | Scheduled sync; 0 = disabled | 0 |
| Confirm sync mode before sync | Show a dialog with the current mode before manual sync (delete modes get a special warning); sync starts after confirmation | On |
| Show last successful sync in status bar | Status bar shows the last successful sync time | On |
| Sync config files | Also sync `.obsidian/` configuration files | Off |
| Skip hidden files | Ignore files starting with `.` or `_` | On |
| Skip paths (regex) | Exclude paths matching the patterns, comma-separated, e.g. `*.tmp, archive/*` | None |
| Local delete destination | System trash or Obsidian trash | System trash |
| Remote base directory | Change the remote base folder (experimental); applies after confirmation | Default folder |

## Conflict Handling

When both sides changed in bidirectional sync, the strategy decides:

- **Keep newer file** (default): the later modification time wins.
- **Keep larger file**: the larger file wins.
- **Smart conflict handling**: the winner keeps the original filename and the loser is saved as a conflict copy `name.conflict-<timestamp>.ext`, so neither version is lost. Same mtime and size with a different hash also produces a conflict copy.

The settings page offers "Scan conflict copies": it lists conflict copies in the vault and can delete them all after confirmation.

## Safety

### Large-Change Protection

The default threshold is 50%, with presets from 0 to 100 in 10-point steps plus a custom value (0–100). `0` disables protection and `100` allows any percentage. Before any sync mutation, Sync Save compares destructive changes against existing comparable paths (newly added files don't count); if the percentage exceeds the threshold, nothing is changed and the status clearly reports that sync did not run, along with the planned action count.

### Cloud Trash

- Remote deletions always move to `.sync-trash/<date>/` first.
- **Trash retention days**: default 30; permanent removal only after that.
- **Trash cleanup interval (hours)**: scheduled automatic cleanup; 0 disables it.
- Clean up anytime with "Clean trash now" or the "Clean cloud trash" command.

### Verified Writes

Downloads and writes verify content integrity first, then replace atomically via a temporary file, so a failed write cannot empty an existing file.

## End-to-End Encryption

- Enter an **encryption password** in the encryption settings to enable it; leave it empty to disable (files stored in plaintext).
- Algorithm: AES-256-GCM (Web Crypto API); the key is derived from the password with PBKDF2 (SHA-256, 600,000 iterations), and each file uses a random salt and IV.
- Encryption happens locally before upload; the cloud only stores ciphertext. **Keep the password safe**: losing it makes cloud files undecryptable, and all devices must use the same password to sync with each other.

## Operation and Status

- **Ribbon icon**: click to sync now; click again while syncing to stop.
- **Command palette**: sync now, stop sync, open sync settings, clean cloud trash.
- **Status bar**: while syncing it shows `[PROVIDER] syncing current/total` with an animated indicator; afterwards it shows synced / last sync time, or sync failed; a run blocked by large-change protection is reported clearly as not executed.
- **Sync log**: the settings page shows this session's sync log with timestamps; copy the whole log or export it as a note.
- **Connection test**: test each provider's connection before syncing, with visual feedback.

## FAQ

- **After authorization the localhost page can't be reached?** That's normal. Copy the full URL or the code after `code=`, paste it back into the authorization-code field, and enable verification.
- **Dropbox shows a user-limit error?** Enter a custom Client ID to use your own Dropbox app.
- **Google authorization expires after a while?** A custom project in Testing status can lose its refresh token after 7 days; re-authorize, or review the project's publishing status.
- **Sync was blocked and reported as not executed?** Large-change protection triggered. Verify the changes are expected first, then adjust the threshold or sync in batches; don't just disable protection and force it.
- **Conflict copies keep piling up?** Switch to keep-newer / keep-larger, or clean up periodically with "Scan conflict copies".
- **Want to exclude some files?** Use skip-path regex rules or skip hidden files; `.obsidian/` config is not synced by default — enable "Sync config files" only if needed.

## Development

```bash
git clone <repo>
cd sync-save-Obsidian
npm install
npm run dev     # development build (watch)
npm run build   # type-check + production build
npm test        # Vitest tests
```

Main structure: `main.ts` plugin entry point; `src/ui/` settings and status bar UI; `src/providers/` cloud providers (S3, WebDAV, Dropbox, OneDrive, Google Drive, Box); `src/sync/` sync engine, planner, encryption, and cleanup logic; `auth-helper/` Box auth relay (Vercel serverless).

## Architecture

```
sync-save-Obsidian/
├── main.ts                 # Plugin entry point
├── styles.css              # Design system and UI styles
├── src/
│   ├── ui/                 # SettingsTab settings panel, SyncStatusBar
│   ├── providers/          # S3, WebDAV, Dropbox, OneDrive, Google Drive, Box
│   ├── sync/               # SyncService engine, SyncPlanner, Encryption, cleanup
│   └── utils/              # PKCE and other utilities
├── auth-helper/            # Box auth relay (Vercel serverless)
├── manifest.json
├── package.json
├── tsconfig.json
└── esbuild.config.mjs
```

## License

MIT
