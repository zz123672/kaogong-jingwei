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

/**
 * 一次性迁移：老版本的帖子状态是 draft/published/approved/hidden，
 * 新版本改为「先审后发」draft/pending/published/blocked。
 * SQLite 不能改 CHECK 约束，只能重建表；这里保留原有数据，把 approved→published、hidden→blocked。
 */
function migratePostStatus(db) {
  const row = db.prepare("SELECT sql FROM sqlite_master WHERE type='table' AND name='posts'").get();
  if (!row || !row.sql.includes("'approved'")) return;

  db.pragma('foreign_keys = OFF');
  const tx = db.transaction(() => {
    db.exec(`
      CREATE TABLE posts_v2 (
        id              INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id         INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        zone            TEXT NOT NULL CHECK (zone IN ('national','province')),
        topic_id        INTEGER REFERENCES topics(id),
        title           TEXT NOT NULL,
        body            TEXT NOT NULL,
        status          TEXT NOT NULL DEFAULT 'pending'
                        CHECK (status IN ('draft','pending','published','blocked')),
        summary         TEXT,
        summary_meta    TEXT,
        moderation_note TEXT,
        created_at      TEXT NOT NULL DEFAULT (datetime('now')),
        published_at    TEXT,
        moderated_at    TEXT
      );
      INSERT INTO posts_v2 (id, user_id, zone, topic_id, title, body, status, summary, summary_meta, created_at, published_at, moderated_at)
      SELECT id, user_id, zone, topic_id, title, body,
             CASE status WHEN 'approved' THEN 'published' WHEN 'hidden' THEN 'blocked' ELSE status END,
             summary, summary_meta, created_at, published_at, moderated_at
      FROM posts;
      DROP TABLE posts;
      ALTER TABLE posts_v2 RENAME TO posts;
      CREATE INDEX IF NOT EXISTS idx_posts_zone ON posts(zone, status);
    `);
  });
  tx();
  db.pragma('foreign_keys = ON');
  console.log('[db] 已迁移 posts.status 到 draft/pending/published/blocked');
}

/**
 * users 表从「纯匿名 token」扩成「可注册账号」：补 email / password_hash 等列。
 * 老库里这些匿名用户 email 为空，注册时直接升级同一行，数据不丢。
 */
function migrateUsersAccount(db) {
  const cols = db.prepare('PRAGMA table_info(users)').all().map((c) => c.name);
  const add = {
    email: 'ALTER TABLE users ADD COLUMN email TEXT',
    password_hash: 'ALTER TABLE users ADD COLUMN password_hash TEXT',
    email_verified: 'ALTER TABLE users ADD COLUMN email_verified INTEGER NOT NULL DEFAULT 0',
    last_login_at: 'ALTER TABLE users ADD COLUMN last_login_at TEXT',
  };
  for (const [name, sql] of Object.entries(add)) {
    if (!cols.includes(name)) db.exec(sql);
  }
  db.exec('CREATE UNIQUE INDEX IF NOT EXISTS idx_users_email ON users(email) WHERE email IS NOT NULL');
}

export function initSchema(db = getDb()) {
  db.exec(fs.readFileSync(SCHEMA_PATH, 'utf8'));
  migratePostStatus(db);
  migrateUsersAccount(db);
  // 老库补列（在表已存在时 CREATE TABLE 不会新增列）
  const cols = db.prepare('PRAGMA table_info(posts)').all().map((c) => c.name);
  if (!cols.includes('moderation_note')) db.exec('ALTER TABLE posts ADD COLUMN moderation_note TEXT');
  return db;
}

export function closeDb() {
  if (_db) { _db.close(); _db = null; }
}

/** 清空业务表（保留表结构），用于重新灌数据 */
export function truncateAll(db = getDb()) {
  const tables = [
    'ai_logs', 'qa_history', 'match_results', 'match_runs', 'favorites', 'todos', 'comments', 'posts', 'topics',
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
