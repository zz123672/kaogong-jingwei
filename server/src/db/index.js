import Database from 'better-sqlite3';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '../../..');

export const DB_PATH = process.env.DB_PATH || path.join(ROOT, 'server/data/app.db');
export const SCHEMA_PATH = path.join(__dirname, 'schema.sql');

let _db = null;

export function getDb() {
  if (_db) return _db;
  fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
  _db = new Database(DB_PATH);
  _db.pragma('journal_mode = WAL');
  _db.pragma('foreign_keys = ON');
  return _db;
}

export function initSchema(db = getDb()) {
  db.exec(fs.readFileSync(SCHEMA_PATH, 'utf8'));
  return db;
}

export function closeDb() {
  if (_db) { _db.close(); _db = null; }
}

/** 清空业务表（保留表结构），用于重新灌数据 */
export function truncateAll(db = getDb()) {
  const tables = [
    'ai_logs', 'match_results', 'match_runs', 'favorites', 'todos', 'comments', 'posts', 'topics',
    'feedbacks', 'policy_chunks', 'province_scores', 'cutoff_scores', 'timeline_events',
    'positions', 'changelog_entries', 'profiles', 'documents', 'exam_cycles', 'sources',
  ];
  db.pragma('foreign_keys = OFF');
  for (const t of tables) db.exec(`DELETE FROM ${t}`);
  db.exec("DELETE FROM sqlite_sequence WHERE name NOT IN ('users')");
  db.pragma('foreign_keys = ON');
}

export function readJson(relPath) {
  return JSON.parse(fs.readFileSync(path.join(ROOT, 'server/data', relPath), 'utf8'));
}
