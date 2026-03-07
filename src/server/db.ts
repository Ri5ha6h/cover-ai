import { mkdirSync } from "node:fs"
import path from "node:path"
import Database from "better-sqlite3"
import { drizzle } from "drizzle-orm/better-sqlite3"
import * as schema from "@/server/db/schema"

const DATA_DIR = path.join(process.cwd(), "data")
const DB_FILE = path.join(DATA_DIR, "app.db")

function ensureSchema(connection: Database.Database) {
  connection.exec(`
    CREATE TABLE IF NOT EXISTS resumes (
      id TEXT PRIMARY KEY NOT NULL,
      name TEXT NOT NULL,
      original_file_name TEXT NOT NULL,
      mime_type TEXT NOT NULL,
      source_kind TEXT NOT NULL,
      file_path TEXT NOT NULL,
      file_size_bytes INTEGER NOT NULL,
      parsed_text TEXT NOT NULL DEFAULT '',
      parse_status TEXT NOT NULL DEFAULT 'pending',
      parse_warnings TEXT NOT NULL DEFAULT '[]',
      profile_json TEXT NOT NULL DEFAULT '{}',
      last_used_at TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS applications (
      id TEXT PRIMARY KEY NOT NULL,
      resume_id TEXT NOT NULL REFERENCES resumes(id),
      resume_snapshot_name TEXT NOT NULL,
      resume_snapshot_text TEXT NOT NULL,
      company_name TEXT,
      role_title TEXT,
      job_description TEXT NOT NULL,
      job_description_hash TEXT NOT NULL,
      generation_status TEXT NOT NULL DEFAULT 'draft',
      blocking_issues TEXT NOT NULL DEFAULT '[]',
      selected_variant_id TEXT,
      final_letter_markdown TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS cover_letter_variants (
      id TEXT PRIMARY KEY NOT NULL,
      application_id TEXT NOT NULL REFERENCES applications(id),
      variant_index INTEGER NOT NULL,
      title TEXT NOT NULL,
      tone_label TEXT NOT NULL,
      summary TEXT NOT NULL,
      content_markdown TEXT NOT NULL,
      match_rationale TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS generation_runs (
      id TEXT PRIMARY KEY NOT NULL,
      application_id TEXT NOT NULL REFERENCES applications(id),
      provider TEXT NOT NULL,
      model TEXT NOT NULL,
      prompt_version TEXT NOT NULL,
      input_summary TEXT NOT NULL,
      raw_response TEXT,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS applications_resume_id_idx
    ON applications (resume_id);

    CREATE INDEX IF NOT EXISTS cover_letter_variants_application_id_idx
    ON cover_letter_variants (application_id);

    CREATE INDEX IF NOT EXISTS generation_runs_application_id_idx
    ON generation_runs (application_id);
  `)
}

declare global {
  var __coverLetterConnection: Database.Database | undefined
  var __coverLetterDb: ReturnType<typeof drizzle> | undefined
}

function createConnection() {
  mkdirSync(DATA_DIR, { recursive: true })

  const connection = new Database(DB_FILE)
  connection.pragma("foreign_keys = ON")
  connection.pragma("journal_mode = WAL")
  connection.pragma("busy_timeout = 5000")
  connection.pragma("synchronous = NORMAL")
  ensureSchema(connection)

  return connection
}

export function getConnection() {
  if (!globalThis.__coverLetterConnection) {
    globalThis.__coverLetterConnection = createConnection()
  }

  return globalThis.__coverLetterConnection
}

export function getDb() {
  if (!globalThis.__coverLetterDb) {
    globalThis.__coverLetterDb = drizzle(getConnection(), { schema })
  }

  return globalThis.__coverLetterDb
}

export const appPaths = {
  dataDir: DATA_DIR,
  dbFile: DB_FILE,
  uploadsDir: path.join(DATA_DIR, "uploads", "resumes"),
  tesseractCacheDir: path.join(DATA_DIR, ".tesseract-cache"),
}
