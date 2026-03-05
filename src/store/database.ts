import Database from 'better-sqlite3';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

const SCHEMA_VERSION = 1;

/**
 * Initialize and return a better-sqlite3 Database instance.
 * Creates the data directory if it doesn't exist.
 * Automatically creates tables and runs migrations.
 */
export function initDatabase(dbPath: string): Database.Database {
    // Ensure directory exists
    mkdirSync(dirname(dbPath), { recursive: true });

    const db = new Database(dbPath);

    // Performance and safety settings
    db.pragma('journal_mode = WAL');
    db.pragma('foreign_keys = ON');
    db.pragma('busy_timeout = 5000');

    // Run migrations
    migrate(db);

    return db;
}

/**
 * Initialize an in-memory database for testing.
 */
export function initMemoryDatabase(): Database.Database {
    const db = new Database(':memory:');
    db.pragma('foreign_keys = ON');
    migrate(db);
    return db;
}

function migrate(db: Database.Database): void {
    const currentVersion = db.pragma('user_version', { simple: true }) as number;

    if (currentVersion < 1) {
        migrateToV1(db);
    }

    // Future migrations go here:
    // if (currentVersion < 2) { migrateToV2(db); }
}

function migrateToV1(db: Database.Database): void {
    db.exec(`
    CREATE TABLE IF NOT EXISTS skills (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      description TEXT,
      protection_level INTEGER NOT NULL CHECK (protection_level IN (1, 2, 3)),
      tags TEXT DEFAULT '[]',
      status TEXT DEFAULT 'active' CHECK (status IN ('active', 'archived')),
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id TEXT PRIMARY KEY,
      skill_id TEXT,
      caller_agent_id TEXT,
      action TEXT NOT NULL,
      request_summary TEXT,
      response_summary TEXT,
      fields_removed TEXT DEFAULT '[]',
      protection_level_applied INTEGER,
      blocked INTEGER DEFAULT 0,
      block_reason TEXT,
      original_length INTEGER,
      filtered_length INTEGER,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS licenses (
      id TEXT PRIMARY KEY,
      skill_id TEXT NOT NULL REFERENCES skills(id),
      grantee_agent_id TEXT NOT NULL,
      duration_days INTEGER NOT NULL,
      max_invocations INTEGER,
      invocations_used INTEGER DEFAULT 0,
      note TEXT,
      status TEXT DEFAULT 'active' CHECK (status IN ('active', 'expired', 'revoked')),
      granted_at TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      revoked_at TEXT,
      revoke_reason TEXT
    );

    CREATE INDEX IF NOT EXISTS idx_audit_logs_skill_id ON audit_logs(skill_id);
    CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON audit_logs(created_at);
    CREATE INDEX IF NOT EXISTS idx_audit_logs_caller ON audit_logs(caller_agent_id);
    CREATE INDEX IF NOT EXISTS idx_licenses_skill_id ON licenses(skill_id);
    CREATE INDEX IF NOT EXISTS idx_licenses_status ON licenses(status);
    CREATE INDEX IF NOT EXISTS idx_skills_status ON skills(status);
  `);

    db.pragma(`user_version = ${SCHEMA_VERSION}`);
}
