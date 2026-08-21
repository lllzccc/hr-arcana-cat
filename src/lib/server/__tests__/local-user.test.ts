import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { getDb, resetDbForTests } from "@/lib/server/db";
import { setTestDbPath } from "@/lib/server/paths";
import { LOCAL_GAME_USER_ID, LocalGameAdminError, requireLocalGameAdmin } from "@/lib/server/local-user";

describe("requireLocalGameAdmin", () => {
  let tmpDir: string;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "local-user-test-"));
    setTestDbPath(path.join(tmpDir, "test.db"));
    resetDbForTests();
  });

  afterEach(() => {
    resetDbForTests();
    setTestDbPath(null);
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it("resolves the server-owned demo-admin user without any client-supplied identity", () => {
    const user = requireLocalGameAdmin();
    expect(user.id).toBe(LOCAL_GAME_USER_ID);
    expect(user.role).toBe("admin");
  });

  it("throws LocalGameAdminError when the local demo-admin account is not an admin", () => {
    getDb().prepare("UPDATE users SET role = 'user' WHERE id = ?").run(LOCAL_GAME_USER_ID);

    expect(() => requireLocalGameAdmin()).toThrow(LocalGameAdminError);
  });
});
