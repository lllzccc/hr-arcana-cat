import path from "node:path";

function resolveRootDir() {
  const cwd = process.cwd();
  const normalized = cwd.replace(/\\/g, "/");

  if (normalized.endsWith("/.next/standalone")) {
    return path.resolve(cwd, "..", "..");
  }

  return cwd;
}

export const rootDir = resolveRootDir();
export const dataDir = path.join(rootDir, "data");
export const uploadsDir = path.join(rootDir, "uploads");
export const hrUploadsDir = path.join(uploadsDir, "hr-files");
export const logsDir = path.join(rootDir, "logs");
export const configDir = path.join(rootDir, "config");

let testDbPathOverride: string | null = null;
let testUploadsDirOverride: string | null = null;

/**
 * Overrides the resolved database path for isolated tests. Tests must call
 * this with a temporary file path before the first `getDb()` call, and reset
 * it to `null` afterwards so production code keeps using `data/app.db`.
 */
export function setTestDbPath(overridePath: string | null) {
  testDbPathOverride = overridePath;
}

export function getDbPath() {
  return testDbPathOverride ?? path.join(dataDir, "app.db");
}

let testConfigDirOverride: string | null = null;

/**
 * Overrides the resolved config directory for isolated tests. Tests must
 * call this with a temporary directory before exercising secret-file code
 * (e.g. `ai-config.ts`), and reset it to `null` afterwards so production
 * code keeps reading/writing the real `config/` directory.
 */
export function setTestConfigDir(overridePath: string | null) {
  testConfigDirOverride = overridePath;
}

export function getConfigDir() {
  return testConfigDirOverride ?? configDir;
}

/**
 * Overrides the uploads root for isolated tests. Production keeps using
 * `<project>/uploads`; tests point this at a temporary directory so
 * material fixtures never touch real `uploads/`.
 */
export function setTestUploadsDir(overridePath: string | null) {
  testUploadsDirOverride = overridePath;
}

export function getUploadsDir() {
  return testUploadsDirOverride ?? uploadsDir;
}

export function getHrUploadsDir() {
  return path.join(getUploadsDir(), "hr-files");
}

export function getExtractedUploadsDir() {
  return path.join(getHrUploadsDir(), "extracted");
}

/** Always store SQLite paths as posix-style `uploads/...` relatives. */
export function toStoredUploadPath(...parts: string[]) {
  return ["uploads", ...parts].join("/");
}

/**
 * Resolves a stored `uploads/...` relative path against the active uploads
 * root (real project uploads, or the test override).
 */
export function resolveStoredUploadPath(storedPath: string) {
  const normalized = storedPath.replace(/\\/g, "/");
  const withoutPrefix = normalized.replace(/^uploads\//, "");
  return path.join(getUploadsDir(), ...withoutPrefix.split("/"));
}
