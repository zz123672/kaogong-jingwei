import { Router } from 'express';

export default function metaRoutes(db) {
  const r = Router();

  const q = {
    sources: db.prepare('SELECT * FROM sources ORDER BY exam_type, id'),
    docs: db.prepare('SELECT * FROM documents ORDER BY published_at DESC'),
    cycles: db.prepare('SELECT * FROM exam_cycles ORDER BY exam_type, year DESC'),
  };

  // 数据来源说明页
  r.get('/meta/sources', (req, res) => {
    const sources = q.sources.all().map((s) => {
      const docs = q.docs.all().filter((d) => d.source_id === s.id).map((d) => ({
        id: d.id, title: d.title, url: d.url, publisher: d.publisher, published_at: d.published_at,
        fetched_at: d.fetched_at, coverage: d.coverage, doc_type: d.doc_type, note: d.note, cycle_code: d.cycle_code,
      }));
      const positions = db.prepare('SELECT COUNT(*) c FROM positions p JOIN documents d ON d.id = p.doc_id WHERE d.source_id = ?').get(s.id).c;
      return { ...s, documents: docs, stats: { documents: docs.length, positions } };
    });
    res.json({ sources, collected_at: '2026-11-29', note: '每条数据均可点开原文链接核实；采集日期为数据进入本产品的日期。' });
  });

  // 已收录范围（含明确"暂未覆盖"清单）
  r.get('/meta/coverage', (req, res) => {
    const cycles = q.cycles.all().map((c) => {
      const positions = db.prepare('SELECT COUNT(*) c, SUM(headcount) h FROM positions WHERE cycle_code = ?').get(c.code);
      const cutoffs = db.prepare('SELECT COUNT(*) c FROM cutoff_scores WHERE cycle_code = ?').get(c.code).c;
      const provScores = db.prepare('SELECT COUNT(*) c FROM province_scores WHERE cycle_code = ?').get(c.code).c;
      const tl = db.prepare('SELECT COUNT(*) c, SUM(CASE WHEN is_confirmed = 1 THEN 1 ELSE 0 END) cf FROM timeline_events WHERE cycle_code = ?').get(c.code);
      const chunks = db.prepare(`
        SELECT COUNT(*) c FROM policy_chunks pc JOIN documents d ON d.id = pc.doc_id WHERE d.cycle_code = ?
      `).get(c.code).c;
      return {
        code: c.code, label: c.label, exam_type: c.exam_type, region: c.region, year: c.year, status: c.status,
        coverage_note: c.coverage_note,
        stats: {
          positions: positions.c || 0,
          headcount: positions.h || 0,
          cutoffs: cutoffs || 0,
          province_scores: provScores || 0,
          timeline_confirmed: tl.cf || 0,
          timeline_total: tl.c || 0,
          policy_chunks: chunks || 0,
        },
      };
    });

    const statusRows = db.prepare('SELECT data_status, COUNT(*) n FROM positions GROUP BY data_status').all();
    const docs = q.docs.all().map((d) => ({
      title: d.title, url: d.url, published_at: d.published_at, coverage: d.coverage, doc_type: d.doc_type,
    }));

    res.json({
      generated_at: new Date().toISOString(),
      collected_at: '2026-11-29',
      cycles,
      data_status: statusRows,
      documents: docs,
      scope_statement: '本产品为「已收录范围」型工具，不承诺全国全量。所有数据均可点回官网原文核实。',
      not_covered: [
        { item: '2027年度国考面试名单、调剂职位表、补录职位表', reason: '官方尚未发布或本产品尚未采集；官方发布后会补充并更新采集日期' },
        { item: '各省省考（除浙江省外）', reason: '暂未覆盖。省考数据分散在各省人事考试网，格式不统一，需逐省人工结构化' },
        { item: '浙江省各职位进面最低分', reason: '暂未覆盖。需从各招录单位面试名单逐职位提取，本产品尚未采集，页面显示为“暂未覆盖”而非“没有数据”' },
        { item: '报录比、竞争比', reason: '官方不统一公开，本产品不做该项数据，也不使用第三方整理数据' },
        { item: '2027年度浙江省考', reason: '暂未覆盖，尚未采集该批次公告' },
      ],
    });
  });

  // 更新日志
  r.get('/meta/changelog', (req, res) => {
    const rows = db.prepare('SELECT * FROM changelog_entries ORDER BY sort_order').all();
    res.json({
      entries: rows,
      note: '迭代依据只写可核实的事实（官方公告、原文条款、本产品的数据核验结果），不编造用户数据。',
    });
  });

  // 首页概览
  r.get('/meta/stats', (req, res) => {
    const positions = db.prepare('SELECT COUNT(*) c, SUM(headcount) h FROM positions WHERE cycle_code = ?').get('gk2027');
    const depts = db.prepare("SELECT COUNT(DISTINCT dept_name) c FROM positions WHERE cycle_code = 'gk2027'").get().c;
    const cutoffs = db.prepare('SELECT COUNT(DISTINCT cycle_code) c FROM cutoff_scores WHERE cycle_code LIKE ?').get('gk%').c;
    const chunks = db.prepare('SELECT COUNT(*) c FROM policy_chunks').get().c;
    const feedbacks = db.prepare("SELECT status, COUNT(*) n FROM feedbacks GROUP BY status").all();
    // 注意：不要用 SQL 字符串比较 ISO 时间（'2026-11-29T09:00' 与 '2026-11-29 09:40' 的
    // 第 11 个字符 T(84) > 空格(32)，比较结果永远是错的）。这里统一在 JS 里按时间戳算。
    // 首页数据面板用的真实分布（只做聚合，不派生任何结论性数据）
    const edu = db.prepare(`
      SELECT education k, COUNT(*) c FROM positions WHERE cycle_code = 'gk2027' AND education IS NOT NULL
      GROUP BY education ORDER BY c DESC
    `).all();
    const pol = db.prepare(`
      SELECT political k, COUNT(*) c FROM positions WHERE cycle_code = 'gk2027' GROUP BY political
    `).all();
    const gr = db.prepare(`
      SELECT grassroots k, COUNT(*) c FROM positions WHERE cycle_code = 'gk2027' GROUP BY grassroots
    `).all();
    // 「本科能否报考」按原文表述归类：含「大专」的岗位本科学历同样符合，故并入可报
    const BACHELOR_OK = ['本科及以上', '仅限本科', '本科或硕士研究生', '大专及以上', '大专或本科'];
    const eduRow = (names) => edu.filter((e) => names.includes(e.k)).reduce((a, e) => a + e.c, 0);
    const total = edu.reduce((a, e) => a + e.c, 0);
    const bachelorOk = eduRow(BACHELOR_OK);
    const masterOnly = eduRow(['硕士研究生及以上', '仅限硕士研究生', '仅限博士研究生']);
    const polFree = pol.filter((p) => p.k === '不限').reduce((a, p) => a + p.c, 0);
    const grFree = gr.filter((g) => g.k === '无限制' || g.k === '不限').reduce((a, g) => a + g.c, 0);

    const evs = db.prepare(`
      SELECT * FROM timeline_events WHERE cycle_code = 'gk2027' AND start_at IS NOT NULL ORDER BY sort_order
    `).all();
    const nowMs = Date.now();
    const withMs = evs.map((e) => ({ ...e, _s: Date.parse(e.start_at), _e: e.end_at ? Date.parse(e.end_at) : null }));
    const current = [...withMs].reverse().find((e) => e._s <= nowMs && (!e._e || e._e >= nowMs)) || null;
    const next = withMs.find((e) => e._s > nowMs) || null;
    res.json({
      cycle: { code: 'gk2027', label: '2027年度国家公务员考试' },
      positions: positions.c, headcount: positions.h, depts,
      cutoff_years: cutoffs, policy_chunks: chunks,
      feedbacks,
      current_stage: current || null,
      next_stage: next || null,
      education: edu,
      political: pol,
      grassroots: gr,
      eligibility: {
        total,
        bachelor_ok: bachelorOk,
        bachelor_ok_ratio: total ? bachelorOk / total : 0,
        master_only: masterOnly,
        political_free: polFree,
        political_free_ratio: total ? polFree / total : 0,
        grassroots_free: grFree,
        grassroots_free_ratio: total ? grFree / total : 0,
      },
      ai_enabled: Boolean(process.env.DEEPSEEK_API_KEY),
    });
  });

  r.get('/meta/topics', (req, res) => {
    res.json({ topics: db.prepare('SELECT * FROM topics ORDER BY zone, id').all() });
  });

  return r;
}
