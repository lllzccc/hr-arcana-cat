import fs from "node:fs";
import { randomUUID } from "node:crypto";
import Database from "better-sqlite3";
import type { UserRole } from "@/lib/auth-types";
import {
  configDir,
  dataDir,
  getDbPath,
  getExtractedUploadsDir,
  getHrUploadsDir,
  getUploadsDir,
  logsDir
} from "./paths";
import { createPasswordHash } from "./security";

let db: Database.Database | null = null;

function ensureLocalFolders() {
  for (const dir of [
    dataDir,
    getUploadsDir(),
    getHrUploadsDir(),
    getExtractedUploadsDir(),
    logsDir,
    configDir
  ]) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

function hasColumn(database: Database.Database, table: string, column: string) {
  const columns = database.prepare(`PRAGMA table_info(${table})`).all() as Array<{
    name: string;
  }>;
  return columns.some((item) => item.name === column);
}

function addColumnIfMissing(
  database: Database.Database,
  table: string,
  column: string,
  definition: string
) {
  if (!hasColumn(database, table, column)) {
    database.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  }
}

function seedUser(
  database: Database.Database,
  user: {
    id: string;
    email: string;
    name: string;
    role: UserRole;
    password: string;
  }
) {
  const existing = database
    .prepare("SELECT id, password_hash as passwordHash FROM users WHERE email = ?")
    .get(user.email) as { id: string; passwordHash: string | null } | undefined;

  const now = new Date().toISOString();

  if (existing) {
    if (!existing.passwordHash) {
      const { salt, hash } = createPasswordHash(user.password);
      database
        .prepare(
          `UPDATE users
           SET name = ?, role = ?, password_hash = ?, password_salt = ?, password_hint = ?, status = ?
           WHERE id = ?`
        )
        .run(user.name, user.role, hash, salt, user.password, "active", existing.id);
      return;
    }

    database
      .prepare("UPDATE users SET name = ?, role = ?, status = ? WHERE id = ?")
      .run(user.name, user.role, "active", existing.id);
    return;
  }

  const { salt, hash } = createPasswordHash(user.password);
  database
    .prepare(
      `INSERT INTO users (
        id, email, name, role, password_hash, password_salt, password_hint, status, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      user.id,
      user.email,
      user.name,
      user.role,
      hash,
      salt,
      user.password,
      "active",
      now
    );
}

export function getDb() {
  ensureLocalFolders();

  if (!db) {
    db = new Database(getDbPath());
    db.pragma("journal_mode = WAL");
    db.exec(`
      CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY,
        email TEXT NOT NULL UNIQUE,
        name TEXT NOT NULL,
        role TEXT NOT NULL,
        password_hash TEXT NOT NULL,
        password_salt TEXT NOT NULL,
        password_hint TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'active',
        created_at TEXT NOT NULL,
        last_login_at TEXT
      );

      CREATE TABLE IF NOT EXISTS sessions (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        token_hash TEXT NOT NULL UNIQUE,
        expires_at TEXT NOT NULL,
        created_at TEXT NOT NULL,
        FOREIGN KEY (user_id) REFERENCES users(id)
      );

      CREATE TABLE IF NOT EXISTS ai_config (
        id TEXT PRIMARY KEY,
        provider TEXT NOT NULL,
        model TEXT NOT NULL,
        base_url TEXT NOT NULL,
        api_key_masked TEXT,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS files (
        id TEXT PRIMARY KEY,
        original_name TEXT NOT NULL,
        stored_path TEXT NOT NULL,
        mime_type TEXT,
        size INTEGER NOT NULL,
        user_id TEXT,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS workflow_runs (
        id TEXT PRIMARY KEY,
        workflow_id TEXT NOT NULL,
        question TEXT NOT NULL,
        file_id TEXT,
        user_id TEXT,
        status TEXT NOT NULL,
        result_json TEXT NOT NULL,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS audit_logs (
        id TEXT PRIMARY KEY,
        user_id TEXT,
        action TEXT NOT NULL,
        target_type TEXT,
        target_id TEXT,
        status TEXT NOT NULL,
        message TEXT,
        created_at TEXT NOT NULL,
        FOREIGN KEY (user_id) REFERENCES users(id)
      );

      CREATE TABLE IF NOT EXISTS capabilities (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        domain TEXT NOT NULL,
        description TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'draft',
        version INTEGER NOT NULL DEFAULT 1,
        owner_id TEXT NOT NULL,
        config_json TEXT NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        FOREIGN KEY (owner_id) REFERENCES users(id)
      );

      CREATE TABLE IF NOT EXISTS game_runs (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        instruction TEXT NOT NULL,
        phase TEXT NOT NULL,
        status TEXT NOT NULL,
        skill_snapshots_json TEXT NOT NULL,
        material_ids_json TEXT NOT NULL,
        clarification TEXT,
        requested_outputs_json TEXT NOT NULL,
        report_id TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        FOREIGN KEY (user_id) REFERENCES users(id)
      );

      CREATE TABLE IF NOT EXISTS game_round_attempts (
        id TEXT PRIMARY KEY,
        run_id TEXT NOT NULL,
        phase TEXT NOT NULL,
        attempt INTEGER NOT NULL,
        request_json TEXT NOT NULL,
        response_text TEXT,
        model TEXT,
        status TEXT NOT NULL,
        error_message TEXT,
        duration_ms INTEGER,
        created_at TEXT NOT NULL,
        FOREIGN KEY (run_id) REFERENCES game_runs(id)
      );

      CREATE TABLE IF NOT EXISTS game_reports (
        id TEXT PRIMARY KEY,
        run_id TEXT NOT NULL UNIQUE,
        title TEXT NOT NULL,
        markdown TEXT NOT NULL,
        created_at TEXT NOT NULL,
        FOREIGN KEY (run_id) REFERENCES game_runs(id)
      );
    `);

    addColumnIfMissing(db, "users", "name", "TEXT NOT NULL DEFAULT '演示用户'");
    addColumnIfMissing(db, "users", "role", "TEXT NOT NULL DEFAULT 'user'");
    addColumnIfMissing(db, "users", "password_hash", "TEXT");
    addColumnIfMissing(db, "users", "password_salt", "TEXT");
    addColumnIfMissing(db, "users", "status", "TEXT NOT NULL DEFAULT 'active'");
    addColumnIfMissing(db, "users", "last_login_at", "TEXT");
    addColumnIfMissing(db, "files", "user_id", "TEXT");
    addColumnIfMissing(db, "files", "parse_status", "TEXT NOT NULL DEFAULT 'ready'");
    addColumnIfMissing(db, "files", "parse_error", "TEXT");
    addColumnIfMissing(db, "files", "extracted_path", "TEXT");
    addColumnIfMissing(db, "files", "extracted_chars", "INTEGER NOT NULL DEFAULT 0");
    addColumnIfMissing(db, "workflow_runs", "user_id", "TEXT");

    db.exec(`
      CREATE INDEX IF NOT EXISTS idx_sessions_token_hash ON sessions(token_hash);
      CREATE INDEX IF NOT EXISTS idx_sessions_user_id ON sessions(user_id);
      CREATE INDEX IF NOT EXISTS idx_files_user_id ON files(user_id);
      CREATE INDEX IF NOT EXISTS idx_workflow_runs_user_id ON workflow_runs(user_id);
      CREATE INDEX IF NOT EXISTS idx_audit_logs_user_id ON audit_logs(user_id);
      CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON audit_logs(created_at);
      CREATE INDEX IF NOT EXISTS idx_capabilities_owner_id ON capabilities(owner_id);
      CREATE INDEX IF NOT EXISTS idx_capabilities_status ON capabilities(status);
    `);

    seedUser(db, {
      id: "demo-admin",
      email: "admin@example.com",
      name: "系统管理员",
      role: "admin",
      password: "admin123"
    });
    seedUser(db, {
      id: "demo-user",
      email: "user@example.com",
      name: "演示用户",
      role: "user",
      password: "user123"
    });

    const existingRun = db
      .prepare("SELECT id FROM audit_logs WHERE action = ? LIMIT 1")
      .get("system.init");

    if (!existingRun) {
      db.prepare(
        `INSERT INTO audit_logs (
          id, user_id, action, target_type, target_id, status, message, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        randomUUID(),
        null,
        "system.init",
        "system",
        "starter",
        "success",
        "P0 用户、会话与审计日志已初始化。",
        new Date().toISOString()
      );
    }
  }

  return db;
}

/**
 * Closes and clears the cached database connection so the next `getDb()`
 * call reopens against the current `getDbPath()` value. Test-only: lets each
 * isolated test point at a fresh temporary database file.
 */
export function resetDbForTests() {
  if (db) {
    db.close();
  }
  db = null;
}
