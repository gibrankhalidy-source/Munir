import { Database } from "bun:sqlite";
import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { seedDatabase } from "./seed.ts";

export type Row = Record<string, any>;

export interface DB {
  all<T = Row>(sql: string, params?: any[]): T[];
  first<T = Row>(sql: string, params?: any[]): T | null;
  run(sql: string, params?: any[]): { changes: number; lastInsertRowid: number };
  exec(sql: string): void;
  raw: Database;
}

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'admin',
  password_hash TEXT NOT NULL,
  created_at TEXT NOT NULL,
  active INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS questionnaires (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT UNIQUE NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'draft',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  published_at TEXT
);

CREATE TABLE IF NOT EXISTS sections (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  questionnaire_id INTEGER NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  order_index INTEGER NOT NULL DEFAULT 0,
  logic TEXT NOT NULL DEFAULT '{}'
);

CREATE TABLE IF NOT EXISTS questions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  questionnaire_id INTEGER NOT NULL,
  section_id INTEGER NOT NULL,
  type TEXT NOT NULL,
  label TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  required INTEGER NOT NULL DEFAULT 1,
  order_index INTEGER NOT NULL DEFAULT 0,
  config TEXT NOT NULL DEFAULT '{}',
  logic TEXT NOT NULL DEFAULT '{}'
);

CREATE TABLE IF NOT EXISTS submissions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  code TEXT UNIQUE NOT NULL,
  questionnaire_id INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'submitted',
  meta TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL,
  submitted_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS answers (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  submission_id INTEGER NOT NULL,
  question_id INTEGER NOT NULL,
  value TEXT NOT NULL,
  UNIQUE (submission_id, question_id)
);

CREATE TABLE IF NOT EXISTS classifications (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  submission_id INTEGER UNIQUE NOT NULL,
  score REAL NOT NULL DEFAULT 0,
  category TEXT NOT NULL,
  breakdown TEXT NOT NULL DEFAULT '{}',
  computed_at TEXT NOT NULL,
  override INTEGER NOT NULL DEFAULT 0,
  note TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS batches (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  batch_code TEXT UNIQUE NOT NULL,
  created_at TEXT NOT NULL,
  finalized_at TEXT,
  seed TEXT NOT NULL,
  summary TEXT NOT NULL DEFAULT '{}',
  locked INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS assignments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  submission_id INTEGER UNIQUE NOT NULL,
  batch_id INTEGER NOT NULL,
  category TEXT NOT NULL,
  grp TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS essays (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  submission_id INTEGER UNIQUE NOT NULL,
  title TEXT NOT NULL DEFAULT '',
  content TEXT NOT NULL DEFAULT '',
  file_name TEXT,
  file_type TEXT,
  file_size INTEGER,
  file_data BLOB,
  feedback TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS rubrics (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  min_score INTEGER NOT NULL DEFAULT 1,
  max_score INTEGER NOT NULL DEFAULT 5,
  weight REAL NOT NULL DEFAULT 1,
  order_index INTEGER NOT NULL DEFAULT 0,
  active INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS evaluations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  essay_id INTEGER NOT NULL,
  evaluator_id INTEGER NOT NULL,
  scores TEXT NOT NULL DEFAULT '{}',
  total REAL,
  notes TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE (essay_id, evaluator_id)
);

CREATE TABLE IF NOT EXISTS audit_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  actor TEXT NOT NULL DEFAULT 'system',
  action TEXT NOT NULL,
  entity TEXT NOT NULL DEFAULT '',
  entity_id TEXT NOT NULL DEFAULT '',
  detail TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_questions_section ON questions (section_id);
CREATE INDEX IF NOT EXISTS idx_answers_submission ON answers (submission_id);
CREATE INDEX IF NOT EXISTS idx_assignments_submission ON assignments (submission_id);
`;

let cached: DB | null = null;

function normalize(params: any[] | undefined): any[] {
  if (!params) return [];
  return params.map((value) => {
    if (value === undefined) return null;
    if (typeof value === "boolean") return value ? 1 : 0;
    if (value === null) return null;
    if (typeof value === "object" && !(value instanceof Uint8Array)) {
      return JSON.stringify(value);
    }
    return value;
  });
}

function wrap(raw: Database): DB {
  return {
    raw,
    exec(sql: string) {
      raw.exec(sql);
    },
    all<T = Row>(sql: string, params?: any[]): T[] {
      return raw.query(sql).all(...(normalize(params) as any[])) as T[];
    },
    first<T = Row>(sql: string, params?: any[]): T | null {
      const row = raw.query(sql).get(...(normalize(params) as any[]));
      return (row as T) ?? null;
    },
    run(sql: string, params?: any[]) {
      const result = raw.query(sql).run(...(normalize(params) as any[]));
      return {
        changes: Number(result.changes ?? 0),
        lastInsertRowid: Number(result.lastInsertRowid ?? 0),
      };
    },
  } as DB;
}

export function getDb(): DB {
  if (cached) return cached;

  const path = process.env.DATABASE_PATH
    ? resolve(process.cwd(), process.env.DATABASE_PATH)
    : resolve(process.cwd(), "data", "research.db");

  mkdirSync(dirname(path), { recursive: true });

  const raw = new Database(path, { create: true });
  raw.exec("PRAGMA journal_mode = WAL;");
  raw.exec("PRAGMA foreign_keys = ON;");
  raw.exec(SCHEMA);

  const db = wrap(raw);
  seedDatabase(db);
  cached = db;
  return db;
}

export function nowIso(): string {
  return new Date().toISOString();
}

export function parseJson<T>(value: string | null | undefined, fallback: T): T {
  if (!value) return fallback;
  try {
    return JSON.parse(value) as T;
  } catch {
    return fallback;
  }
}

export function getSetting<T>(db: DB, key: string, fallback: T): T {
  const row = db.first<{ value: string }>("SELECT value FROM settings WHERE key = ?", [key]);
  if (!row) return fallback;
  return parseJson<T>(row.value, fallback);
}

export function setSetting(db: DB, key: string, value: unknown): void {
  db.run(
    "INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
    [key, JSON.stringify(value)],
  );
}

export function audit(
  db: DB,
  actor: string,
  action: string,
  entity: string,
  entityId: string | number,
  detail: unknown = {},
): void {
  db.run(
    "INSERT INTO audit_log (actor, action, entity, entity_id, detail, created_at) VALUES (?, ?, ?, ?, ?, ?)",
    [actor, action, entity, String(entityId), JSON.stringify(detail), nowIso()],
  );
}
