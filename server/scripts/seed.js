/**
 * 数据库初始化 / 灌数据脚本
 * 运行：npm run seed
 * 行为：建表 → 清空业务表 → 写入数据源、官方原文、考试批次、合格线、时间节点、
 *       导入官方职位表原件 → 写入迭代记录与站点说明帖
 * 幂等：可反复执行，每次重建
 */
import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { getDb, initSchema, truncateAll, readJson, DB_PATH } from '../src/db/index.js';
import { importPositions } from './import-positions.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '../..');
const DATA = path.join(ROOT, 'server/data');

const COLLECTED_AT = '2026-11-29';

const db = initSchema(getDb());
truncateAll(db);

const stats = {};
const today = COLLECTED_AT;

// ---------- 1. 数据源 ----------
const insertSource = db.prepare(`
  INSERT INTO sources (code, name, org, base_url, exam_type, region, coverage_note, collected_at)
  VALUES (@code, @name, @org, @base_url, @exam_type, @region, @coverage_note, @collected_at)
`);
const sourceIdByCode = {};
for (const s of readJson('sources.json')) {
  const info = insertSource.run({ ...s, collected_at: s.collected_at || today });
  sourceIdByCode[s.code] = info.lastInsertRowid;
}
stats.sources = Object.keys(sourceIdByCode).length;

// ---------- 2. 考试批次 ----------
const insertCycle = db.prepare(`
  INSERT INTO exam_cycles (code, label, exam_type, region, year, status, source_id, coverage_note)
  VALUES (@code, @label, @exam_type, @region, @year, @status, @source_id, @coverage_note)
`);
for (const c of readJson('cycles.json')) {
  insertCycle.run({
    code: c.code, label: c.label, exam_type: c.exam_type, region: c.region,
    year: c.year, status: c.status, source_id: sourceIdByCode[c.source], coverage_note: c.coverage_note,
  });
}
stats.cycles = readJson('cycles.json').length;

// ---------- 3. 官方原文 + 政策分块 ----------
const docs = readJson('documents.json');
const guideChunks = JSON.parse(fs.readFileSync(path.join(DATA, 'policy.gk2027.json'), 'utf8'));

const insertDoc = db.prepare(`
  INSERT INTO documents (source_id, cycle_code, doc_type, title, url, publisher, published_at, fetched_at, content, coverage, note)
  VALUES (@source_id, @cycle_code, @doc_type, @title, @url, @publisher, @published_at, @fetched_at, @content, @coverage, @note)
`);
const insertChunk = db.prepare(`
  INSERT INTO policy_chunks (doc_id, seq, heading, content) VALUES (?, ?, ?, ?)
`);
const docIdByKey = {};

const seedDocs = db.transaction(() => {
  for (const d of docs) {
    const info = insertDoc.run({
      source_id: sourceIdByCode[d.source],
      cycle_code: d.cycle,
      doc_type: d.doc_type,
      title: d.title,
      url: d.url,
      publisher: d.publisher || null,
      published_at: d.published_at || null,
      fetched_at: today,
      content: d.content || null,
      coverage: d.coverage || '全文',
      note: d.note || null,
    });
    docIdByKey[d.key] = info.lastInsertRowid;

    if (d.key === 'doc_guide_2027') {
      let seq = 0;
      for (const c of guideChunks) {
        insertChunk.run(info.lastInsertRowid, ++seq, c.heading, c.content);
      }
    } else if (Array.isArray(d.chunks)) {
      let seq = 0;
      for (const c of d.chunks) insertChunk.run(info.lastInsertRowid, ++seq, c.heading, c.content);
    }
  }
});
seedDocs();
stats.documents = docs.length;
stats.policyChunks = db.prepare('SELECT COUNT(*) c FROM policy_chunks').get().c;

// ---------- 4. 合格线 ----------
const insertCutoff = db.prepare(`
  INSERT INTO cutoff_scores (cycle_code, category, total_score, xingce_score, specialty_score, note, doc_id, source_url, published_at, collected_at)
  VALUES (@cycle_code, @category, @total_score, @xingce_score, @specialty_score, @note, @doc_id, @source_url, @published_at, @collected_at)
`);
const docMeta = Object.fromEntries(docs.map((d) => [d.key, d]));
let cutoffCount = 0;
for (const [file, cycleDefault] of [['cutoffs.gk.json', null], ['cutoffs.zj.json', null]]) {
  for (const c of readJson(file)) {
    const doc = docMeta[c.doc];
    insertCutoff.run({
      cycle_code: c.cycle,
      category: c.category,
      total_score: c.total ?? null,
      xingce_score: c.xingce ?? null,
      specialty_score: c.specialty ?? null,
      note: c.note ?? null,
      doc_id: docIdByKey[c.doc] ?? null,
      source_url: doc.url,
      published_at: doc.published_at,
      collected_at: today,
    });
    cutoffCount++;
  }
}
stats.cutoffs = cutoffCount;

// ---------- 5. 时间节点 ----------
const insertTimeline = db.prepare(`
  INSERT INTO timeline_events (cycle_code, stage, title, start_at, end_at, note, source_url, is_confirmed, sort_order)
  VALUES (@cycle_code, @stage, @title, @start_at, @end_at, @note, @source_url, @is_confirmed, @sort_order)
`);
for (const t of readJson('timeline.json')) {
  const doc = docMeta[t.doc];
  insertTimeline.run({
    cycle_code: t.cycle, stage: t.stage, title: t.title,
    start_at: t.start_at ?? null, end_at: t.end_at ?? null, note: t.note ?? null,
    source_url: doc.url, is_confirmed: t.confirmed ? 1 : 0, sort_order: t.sort_order ?? 100,
  });
}
stats.timeline = readJson('timeline.json').length;

// ---------- 6. 职位表（官方招考简章原件） ----------
const posFile = path.join(DATA, 'raw/positions-2027-national.xls');
const posDocId = docIdByKey['doc_positions_2027'];
const imported = importPositions(db, posFile, {
  cycle: 'gk2027',
  status: 'mirror',
  docId: posDocId,
  sourceUrl: docMeta['doc_positions_2027'].url,
  collectedAt: today,
});
stats.positions = imported.count;
db.prepare('UPDATE documents SET content = ? WHERE id = ?').run(
  JSON.stringify({ imported_from: 'server/data/raw/positions-2027-national.xls', rows: imported.count }),
  posDocId
);

// ---------- 7. 站点用户（系统小助手） ----------
const systemToken = 'system-assistant';
db.prepare('INSERT INTO users (token, nickname) VALUES (?, ?) ON CONFLICT(token) DO NOTHING').run(systemToken, '考公小助手');
const systemUserId = db.prepare('SELECT id FROM users WHERE token = ?').get(systemToken).id;

const insertTopic = db.prepare('INSERT INTO topics (zone, name) VALUES (?, ?)');
const topics = [
  ['national', '选岗求助'], ['national', '备考经验'], ['national', '报名踩坑'],
  ['province', '浙江省考'], ['province', '进面分数'], ['province', '面试准备'],
];
for (const [zone, name] of topics) insertTopic.run(zone, name);

// 系统说明帖：不是伪造的用户内容，署名"考公小助手"
const insertPost = db.prepare(`
  INSERT INTO posts (user_id, zone, topic_id, title, body, status, created_at, published_at)
  VALUES (?, ?, ?, ?, ?, 'published', datetime('now'), datetime('now'))
`);
insertPost.run(
  systemUserId, 'national', 1,
  '本区使用说明：这里是用户分享，不是官方信息',
  '这个区里所有内容都由用户自己发布，不代表国家公务员局的任何规定。\n\n如果你看到有人贴出"官方说……"，请一定点开他给的链接核实；没有链接的说法，请默认当成个人经验。\n\n要查官方信息，请到「官方信息」区：职位表、合格线、公告原文都在那边，每条都带采集日期和原文链接。\n\n如果发现哪条官方数据有错，直接在对应条目下点「反馈问题」，管理员会在站内把处理进度（待处理/已采纳/已修复）标出来。'
);
insertPost.run(
  systemUserId, 'province', 4,
  '浙江考区说明：已收录范围与"暂未覆盖"提示',
  '目前省考模块只收录了浙江省（2026年度），已收录：分类别笔试合格分数线、成绩查询与面试安排公告。\n\n未收录：各职位进面最低分。这一项要从各招录单位的面试名单里逐职位提取，目前没有采集，页面上会明确写"暂未覆盖"，请不要把这里的空白理解成"没有这个数据"。\n\n其他省份的省考数据尚未收录，页面上会显示"暂未覆盖"。本产品不承诺"全国全量"。'
);

// ---------- 8. 迭代记录 ----------
const changelog = readJson('changelog.json');
const insertChangelog = db.prepare(`
  INSERT INTO changelog_entries (version, title, basis, changes, effect, commit_ref, released_at, sort_order)
  VALUES (@version, @title, @basis, @changes, @effect, @commit_ref, @released_at, @sort_order)
`);
for (const c of changelog) insertChangelog.run(c);
stats.changelog = changelog.length;

// ---------- 汇总 ----------
console.log('数据库已初始化：', DB_PATH);
console.table(stats);
const byStatus = db.prepare('SELECT data_status, COUNT(*) n FROM positions GROUP BY data_status').all();
console.log('职位数据状态分布：', byStatus.map((r) => `${r.data_status}=${r.n}`).join(', '));
console.log('提示：now 起执行 npm run dev，或 npm run build && npm start 生产模式');
db.close();
