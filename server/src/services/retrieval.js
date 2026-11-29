/**
 * 官方原文检索（RAG 的 R 部分）
 * ---------------------------------------------------------------
 * 设计取舍：为了让项目可以纯 SQLite 独立运行，这里不做向量检索，
 * 而是用"中文二元切分 + 标题加权"的轻量匹配。语料只有百来条官方问答，
 * 这个方式足够稳，而且结果完全可解释、可回溯到具体条款。
 * 检索不到足够依据时返回空数组 —— 上层据此拒答，不给幻觉留口子。
 */

const STOP_WORDS = [
  '请问', '能不能', '可不可以', '是否', '可以', '怎么', '如何', '什么', '哪些', '多少',
  '我的', '我是', '我算', '我们', '一下', '这个', '那个', '如果', '还是', '或者', '以及',
  '现在', '今年', '需要', '要求', '条件', '问题', '帮忙', '谢谢', '麻烦',
];

function normalize(text) {
  return (text || '')
    .replace(/[\s\u3000]+/g, '')
    .replace(/[，。！？、；：""''（）《》【】…—·,.!?;:"'()<>\[\]]/g, '');
}

/** 中文按二元切分 + 英文/数字原生词，过滤停用词 */
export function extractTerms(query) {
  let q = query || '';
  for (const w of STOP_WORDS) q = q.split(w).join(' ');
  const terms = new Set();
  for (const seg of q.split(/[\s\u3000]+/)) {
    const s = normalize(seg);
    if (!s) continue;
    const latin = s.match(/[a-z0-9]{2,}/gi);
    if (latin) latin.forEach((w) => terms.add(w.toLowerCase()));
    const cjk = s.replace(/[^\u4e00-\u9fa5]/g, '');
    if (cjk.length === 1) terms.add(cjk);
    for (let i = 0; i < cjk.length - 1; i++) terms.add(cjk.slice(i, i + 2));
    if (cjk.length >= 3) for (let i = 0; i < cjk.length - 2; i++) terms.add(cjk.slice(i, i + 3));
  }
  return [...terms];
}

let cache = null;
function loadChunks(db) {
  if (cache) return cache;
  const rows = db.prepare(`
    SELECT c.id, c.heading, c.content, c.seq,
           d.id AS doc_id, d.title, d.url, d.publisher, d.published_at, d.fetched_at, d.coverage, d.doc_type, d.cycle_code,
           cy.label AS cycle_label
    FROM policy_chunks c
    JOIN documents d ON d.id = c.doc_id
    LEFT JOIN exam_cycles cy ON cy.code = d.cycle_code
  `).all();
  cache = rows.map((r) => ({
    ...r,
    short: shortName(r),
    _h: normalize(r.heading),
    _c: normalize(r.content),
  }));
  return cache;
}

export function invalidateRetrievalCache() {
  cache = null;
}

function shortName(r) {
  const label = (r.cycle_label || '').replace('国家公务员考试', '国考').replace('浙江省公务员考试（省考）', '浙江省考');
  if (/报考指南/.test(r.title)) return `${label}报考指南`;
  if (/分数线|合格分数线/.test(r.title)) return `${label}合格线公告`;
  if (/公告/.test(r.title)) return `${label}公告`;
  return label || r.title;
}

/**
 * @returns {Array<{chunkId, heading, content, score, source:{short,title,url,publisher,published_at,coverage}>}
 */
export function retrievePolicy(db, query, { limit = 4, minScore = 9 } = {}) {
  const chunks = loadChunks(db);
  const terms = extractTerms(query);
  if (!terms.length) return [];

  const scored = [];
  for (const c of chunks) {
    let score = 0;
    let hit = 0;
    for (const t of terms) {
      const inHead = c._h.includes(t);
      const inBody = c._c.includes(t);
      if (!inHead && !inBody) continue;
      hit++;
      // 三字以上词更具体（如“留学回国”“基层工作”），命中标题时给更高权重
      score += (inHead ? (t.length >= 3 ? 6 : 3) : 0) + (inBody ? 1.5 : 0) + (t.length >= 3 ? 1 : 0);
    }
    if (!hit) continue;
    // 注意：不要用"命中率"过滤。用户问句通常很长（口语、时间、身份背景），
    // 优质条款的命中率天然很低，按比例过滤会把正确答案筛掉。
    // 这里改用"绝对命中数 + 加权得分"双门槛。
    if (hit < 2) continue;
    scored.push({ c, score, hit });
  }

  scored.sort((a, b) => b.score - a.score || a.c.seq - b.c.seq);
  return scored
    // 门槛定在 9：实测有效问题（应届生、基层经历、改报、合格线）都在 10.5 分以上，
    // 而"面试穿什么西装"这类只在通用词上撞到一条无关原文的问题只有 8.5 分。
    // 宁可拒答，也不拿一条不相关的原文凑数——这正是产品承诺的"检索不到就不回答"。
    .filter((s) => s.score >= minScore)
    .filter((s) => s.hit >= 2)
    .slice(0, limit)
    .map(({ c, score }) => ({
      chunkId: c.id,
      heading: c.heading,
      content: c.content,
      score: Number(score.toFixed(2)),
      source: {
        docId: c.doc_id,
        short: c.short,
        title: c.title,
        url: c.url,
        publisher: c.publisher,
        published_at: c.published_at,
        fetched_at: c.fetched_at,
        coverage: c.coverage,
      },
    }));
}

/** 去重后的出处列表（同一份原文只出现一次，保留最相关的那条 chunk 序号） */
export function dedupeSources(hits) {
  const seen = new Map();
  for (const h of hits) {
    const key = h.source.docId;
    if (!seen.has(key)) seen.set(key, { ...h.source, chunks: [h.heading] });
    else seen.get(key).chunks.push(h.heading);
  }
  return [...seen.values()];
}

/** 把召回内容拼成给模型的上下文（带编号，方便模型只引用这些编号） */
export function buildContext(hits) {
  return hits
    .map((h, i) => `【原文${i + 1}】${h.source.title}｜${h.heading}\n${h.content}`)
    .join('\n\n');
}
