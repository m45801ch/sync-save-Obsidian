import { describe, expect, it } from "vitest";
import { encodeGoogleDriveRequest, flattenGoogleDriveTree, GoogleDriveProvider, resolveGoogleCredentials } from "./GoogleDriveProvider";

describe("Google Drive credentials", () => {
  it("uses the custom pair when both are filled", () => {
    expect(resolveGoogleCredentials(" my-id ", " my-secret ")).toEqual({ clientId: "my-id", clientSecret: "my-secret" });
  });

  it("falls back to the built-in pair when both are blank", () => {
    const resolved = resolveGoogleCredentials("", "  ");
    expect(resolved?.clientId).toContain(".apps.googleusercontent.com");
    expect(resolved?.clientSecret.length).toBeGreaterThan(0);
  });

  it("rejects a half-filled pair instead of mixing custom and default", () => {
    expect(resolveGoogleCredentials("my-id", "")).toBeNull();
    expect(resolveGoogleCredentials("", "my-secret")).toBeNull();
  });
});

describe("Google Drive transport", () => {
  it("sends existing-file bytes without JSON serialization", () => {
    const content = new TextEncoder().encode("original note").buffer;
    const request = encodeGoogleDriveRequest(content);

    expect(request.contentType).toBe("application/octet-stream");
    expect(new TextDecoder().decode(request.body as ArrayBuffer)).toBe("original note");
  });

  it("includes nested files with relative paths", () => {
    expect(flattenGoogleDriveTree("root", [{
      parentId: "root", files: [{ id: "folder", name: "notes", mimeType: "application/vnd.google-apps.folder", modifiedTime: "2026-01-01T00:00:00Z" }],
    }, {
      parentId: "folder", files: [{ id: "note", name: "a.md", mimeType: "text/markdown", modifiedTime: "2026-01-02T00:00:00Z", size: "3" }],
    }])).toEqual([{ path: "notes/a.md", mtime: Date.parse("2026-01-02T00:00:00Z"), size: 3 }]);
  });

  it("lists every page in each nested folder", async () => {
    const provider = new GoogleDriveProvider({
      authType: "token",
      accessToken: "token",
      clientId: "",
      clientSecret: "",
      refreshToken: "",
    }, "SyncSaveObsidian");
    const urls: string[] = [];
    const responses = [
      { files: [{ id: "folder", name: "notes", mimeType: "application/vnd.google-apps.folder", modifiedTime: "2026-01-01T00:00:00Z" }], nextPageToken: "root-page-2" },
      { files: [{ id: "root-file", name: "root.md", mimeType: "text/markdown", modifiedTime: "2026-01-02T00:00:00Z", size: "4" }] },
      { files: [{ id: "nested-file", name: "a.md", mimeType: "text/markdown", modifiedTime: "2026-01-03T00:00:00Z", size: "3" }] },
    ];

    (provider as any).rootFolderId = "root";
    (provider as any).request = async (_method: string, url: string) => {
      urls.push(url);
      const data = responses.shift();
      if (!data) throw new Error("Unexpected request");
      return { ok: true, status: 200, json: async () => data };
    };

    await expect(provider.listFiles("")).resolves.toEqual([
      { path: "root.md", mtime: Date.parse("2026-01-02T00:00:00Z"), size: 4 },
      { path: "notes/a.md", mtime: Date.parse("2026-01-03T00:00:00Z"), size: 3 },
    ]);
    expect(urls.map((url) => decodeURIComponent(new URL(url).searchParams.get("q") || ""))).toEqual([
      "'root' in parents and trashed=false",
      "'root' in parents and trashed=false",
      "'folder' in parents and trashed=false",
    ]);
    expect(new URL(urls[1]).searchParams.get("pageToken")).toBe("root-page-2");
  });

  it("does not create folders while looking up a missing download", async () => {
    const provider = new GoogleDriveProvider({
      authType: "token",
      accessToken: "token",
      clientId: "",
      clientSecret: "",
      refreshToken: "",
    }, "SyncSaveObsidian");
    const methods: string[] = [];

    (provider as any).rootFolderId = "root";
    (provider as any).request = async (method: string) => {
      methods.push(method);
      if (method !== "GET") throw new Error("Read operation created a folder");
      return { ok: true, status: 200, json: async () => ({ files: [] }) };
    };

    await expect(provider.downloadFile("notes/a.md")).rejects.toThrow("File not found: notes/a.md");
    expect(methods).toEqual(["GET"]);
  });

  it("does not create folders while looking up a missing delete target", async () => {
    const provider = new GoogleDriveProvider({
      authType: "token",
      accessToken: "token",
      clientId: "",
      clientSecret: "",
      refreshToken: "",
    }, "SyncSaveObsidian");
    const methods: string[] = [];

    (provider as any).rootFolderId = "root";
    (provider as any).request = async (method: string) => {
      methods.push(method);
      if (method !== "GET") throw new Error("Delete lookup created a folder");
      return { ok: true, status: 200, json: async () => ({ files: [] }) };
    };

    await expect(provider.deleteFile("notes/a.md")).resolves.toBeUndefined();
    expect(methods).toEqual(["GET"]);
  });

  it("does not resolve parent folders again when overwriting an existing file", async () => {
    const provider = new GoogleDriveProvider({
      authType: "token",
      accessToken: "token",
      clientId: "",
      clientSecret: "",
      refreshToken: "",
    }, "SyncSaveObsidian");
    const methods: string[] = [];
    const requests = [
      { method: "GET", data: { files: [{ id: "notes" }] } },
      { method: "GET", data: { files: [{ id: "note" }] } },
      { method: "PATCH", data: {} },
      { method: "PATCH", data: {} },
    ];

    (provider as any).rootFolderId = "root";
    (provider as any).request = async (method: string) => {
      methods.push(method);
      const request = requests.shift();
      if (!request || request.method !== method) {
        throw new Error(`Unexpected ${method} request`);
      }
      return { ok: true, status: 200, json: async () => request.data };
    };

    await expect(provider.uploadFile("notes/a.md", new ArrayBuffer(0), Date.parse("2026-01-03T00:00:00Z"))).resolves.toBeUndefined();
    expect(methods).toEqual(["GET", "GET", "PATCH", "PATCH"]);
  });

  it("trashes older same-path duplicates and keeps the newest", async () => {
    const provider = new GoogleDriveProvider({
      authType: "token",
      accessToken: "token",
      clientId: "",
      clientSecret: "",
      refreshToken: "",
    }, "SyncSaveObsidian");
    const patched: string[] = [];
    const listing = {
      files: [
        { id: "old", name: "a.md", mimeType: "text/markdown", modifiedTime: "2026-01-01T00:00:00Z", size: "3" },
        { id: "new", name: "a.md", mimeType: "text/markdown", modifiedTime: "2026-01-03T00:00:00Z", size: "3" },
        { id: "mid", name: "a.md", mimeType: "text/markdown", modifiedTime: "2026-01-02T00:00:00Z", size: "3" },
        { id: "solo", name: "b.md", mimeType: "text/markdown", modifiedTime: "2026-01-01T00:00:00Z", size: "1" },
      ],
    };

    (provider as any).rootFolderId = "root";
    (provider as any).request = async (method: string, url: string, body?: unknown) => {
      if (method === "GET") return { ok: true, status: 200, json: async () => listing };
      patched.push(url);
      expect(body).toEqual({ trashed: true });
      return { ok: true, status: 200, json: async () => ({}) };
    };

    await expect(provider.dedupeRemoteDuplicates()).resolves.toEqual([{ path: "a.md", trashed: 2 }]);
    expect(patched.some((url) => url.endsWith("/files/old"))).toBe(true);
    expect(patched.some((url) => url.endsWith("/files/mid"))).toBe(true);
    expect(patched.some((url) => url.endsWith("/files/new"))).toBe(false);
    expect(patched.some((url) => url.endsWith("/files/solo"))).toBe(false);
  });

  it("does nothing when there are no duplicates", async () => {
    const provider = new GoogleDriveProvider({
      authType: "token",
      accessToken: "token",
      clientId: "",
      clientSecret: "",
      refreshToken: "",
    }, "SyncSaveObsidian");
    const methods: string[] = [];

    (provider as any).rootFolderId = "root";
    (provider as any).request = async (method: string) => {
      methods.push(method);
      return {
        ok: true,
        status: 200,
        json: async () => ({
          files: [{ id: "one", name: "a.md", mimeType: "text/markdown", modifiedTime: "2026-01-01T00:00:00Z", size: "3" }],
        }),
      };
    };

    await expect(provider.dedupeRemoteDuplicates()).resolves.toEqual([]);
    expect(methods).toEqual(["GET"]);
  });
});
