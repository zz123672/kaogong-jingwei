import { Router } from 'express';

export default function cutoffsRoutes(db) {
  const r = Router();

  // ---------- 合格线（国考 + 已收录省考） ----------
  r.get('/cutoffs', (req, res) => {
    const rows = db.prepare(`
      SELECT cs.*, d.title AS doc_title, d.coverage, cy.label AS cycle_label, cy.exam_type, cy.region, cy.year, cy.status
      FROM cutoff_scores cs
      LEFT JOIN documents d ON d.id = cs.doc_id
      LEFT JOIN exam_cycles cy ON cy.code = cs.cycle_code
      ORDER BY cy.exam_type, cy.year DESC, cs.id
    `).all();

    const grouped = new Map();
    for (const row of rows) {
      if (!grouped.has(row.cycle_code)) {
        grouped.set(row.cycle_code, {
          cycle: row.cycle_code,
          label: row.cycle_label,
          examType: row.exam_type,
          region: row.region,
          year: row.year,
          status: row.status,
          docTitle: row.doc_title,
          coverage: row.coverage,
          sourceUrl: row.source_url,
          publishedAt: row.published_at,
          collectedAt: row.collected_at,
          rows: [],
        });
      }
      grouped.get(row.cycle_code).rows.push({
        id: row.id,
        category: row.category,
        total: row.total_score,
        xingce: row.xingce_score,
        specialty: row.specialty_score,
        note: row.note,
      });
    }

    const all = [...grouped.values()];
    res.json({
      national: all.filter((g) => g.examType === 'national'),
      province: all.filter((g) => g.examType === 'province'),
      note: '国考为「总分+行测」双线，省考为分类别单科总分线，两种口径不可直接比较。每条均附官方公告链接与发布日期。',
    });
  });

  // ---------- 省考进面分（未收录时明确返回 covered=false） ----------
  r.get('/province-scores', (req, res) => {
    const cycle = req.query.cycle || 'zj2026';
    const rows = db.prepare('SELECT * FROM province_scores WHERE cycle_code = ? ORDER BY min_score DESC').all(cycle);
    const cycleRow = db.prepare('SELECT * FROM exam_cycles WHERE code = ?').get(cycle);
    const statuses = [...new Set(rows.map((x) => x.data_status))];
    res.json({
      cycle,
      cycleLabel: cycleRow?.label || cycle,
      covered: rows.length > 0,
      count: rows.length,
      dataStatus: statuses,
      items: rows.map((x) => ({
        id: x.id, deptName: x.dept_name, positionName: x.position_name, minScore: x.min_score,
        year: x.year, note: x.note, sourceUrl: x.source_url, dataStatus: x.data_status, collectedAt: x.collected_at,
      })),
      notCoveredReason: rows.length === 0
        ? '暂未覆盖：浙江省各职位进面最低分需从各招录单位公布的面试名单中逐职位提取，本产品尚未采集。此处空白不代表“没有数据”，请勿据此判断竞争情况。'
        : null,
    });
  });

  return r;
}
