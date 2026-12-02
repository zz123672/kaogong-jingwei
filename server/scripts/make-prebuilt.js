/**
 * 生成桌面版随包携带的预置数据库
 * ---------------------------------------------------------------
 * 为什么不能直接复制 app.db：
 *   开发库是 WAL 模式，最近的写入可能还停留在 app.db-wal 里（实测主文件 28MB、
 *   WAL 还有 27MB）。只复制主文件会丢一半数据。
 *
 * 做法：先 wal_checkpoint(TRUNCATE) 把 WAL 落盘，再用 VACUUM INTO 导出一个
 * 干净的单文件——顺带压缩碎片，体积也更小。
 */
import Database from 'better-sqlite3';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '../..');
const SRC = path.join(ROOT, 'server/data/app.db');
const OUT = path.join(ROOT, 'server/data/prebuilt.db');

if (!fs.existsSync(SRC)) {
  console.error('[prebuilt] 找不到', SRC, '，请先运行 npm run seed');
  process.exit(1);
}
if (fs.existsSync(OUT)) fs.unlinkSync(OUT);

const db = new Database(SRC);
const cp = db.pragma('wal_checkpoint(TRUNCATE)');
console.log('[prebuilt] wal_checkpoint:', JSON.stringify(cp));

const target = OUT.replace(/\\/g, '/').replace(/'/g, "''");
db.exec(`VACUUM INTO '${target}'`);
db.close();

/**
 * 清理开发期残留，让用户拿到的库是「刚装好」的状态：
 *   - 开发过程中产生了 200+ 个匿名用户（每次无 cookie 访问都会建一个），
 *     以及随之而来的收藏、待办、提问、匹配记录，全都不该带给用户
 *   - 保留 id=1 的「考公小助手」，它是两条种子说明帖的作者，删了帖子会跟着没
 * 只动 prebuilt.db，开发库一份数据都不改。
 */
const clean = new Database(OUT);
clean.pragma('foreign_keys = ON');
const tx = clean.transaction(() => {
  clean.exec('DELETE FROM ai_logs');
  clean.exec('DELETE FROM match_results');
  for (const t of ['match_runs', 'qa_history', 'favorites', 'todos', 'profiles', 'feedback_counts']) {
    try { clean.exec(`DELETE FROM ${t} WHERE user_id > 1`); } catch { /* 表不存在就跳过 */ }
  }
  clean.exec('DELETE FROM users WHERE id > 1');
  clean.exec("DELETE FROM sqlite_sequence WHERE name = 'users'");
});
tx();
console.log('[prebuilt] 已清理开发期残留（匿名用户、收藏、待办、提问、匹配记录）');
clean.close();

const outDb = new Database(OUT, { readonly: true });
const count = (t) => outDb.prepare(`SELECT COUNT(*) c FROM ${t}`).get().c;
const stat = fs.statSync(OUT);
console.log('[prebuilt] 生成', path.relative(ROOT, OUT), (stat.size / 1024 / 1024).toFixed(1) + 'MB');
console.log('[prebuilt] positions:', count('positions'), '| policy_chunks:', count('policy_chunks'),
  '| documents:', count('documents'), '| cutoffs:', count('cutoff_scores'));
const users = outDb.prepare('SELECT COUNT(*) c FROM users WHERE email IS NOT NULL').get().c;
console.log('[prebuilt] 已注册账号:', users, '（应为 0，预置库不带任何测试账号）');
console.log('[prebuilt] users:', count('users'), '| favorites:', count('favorites'), '| todos:', count('todos'),
  '| qa_history:', count('qa_history'), '| posts:', count('posts'));
outDb.close();
