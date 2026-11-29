import { Router } from 'express';

export default function timelineRoutes(db) {
  const r = Router();

  // 可切换的考试批次（只列出有官方时间节点的批次）
  r.get('/timeline/cycles', (req, res) => {
    const rows = db.prepare(`
      SELECT c.code, c.label, c.exam_type, c.region, c.year, c.coverage_note,
             COUNT(t.id) AS event_count,
             SUM(CASE WHEN t.is_confirmed = 1 THEN 1 ELSE 0 END) AS confirmed_count
      FROM exam_cycles c JOIN timeline_events t ON t.cycle_code = c.code
      GROUP BY c.code
      ORDER BY CASE WHEN c.exam_type = 'national' THEN 0 ELSE 1 END, c.year DESC
    `).all();
    res.json({
      items: rows.map((x) => ({
        code: x.code, label: x.label, examType: x.exam_type, region: x.region, year: x.year,
        coverageNote: x.coverage_note, eventCount: x.event_count, confirmedCount: x.confirmed_count,
        short: x.exam_type === 'national' ? '国考' : `${(x.region || '').replace(/省$/, '')}省考`,
      })),
    });
  });

  r.get('/timeline', (req, res) => {
    const cycle = req.query.cycle || 'gk2027';
    const cycleRow = db.prepare('SELECT * FROM exam_cycles WHERE code = ?').get(cycle);
    const rows = db.prepare(`
      SELECT t.*, d.title AS doc_title, d.coverage
      FROM timeline_events t
      LEFT JOIN documents d ON d.url = t.source_url
      WHERE t.cycle_code = ? ORDER BY t.sort_order, t.start_at
    `).all(cycle);

    const now = Date.now();
    const events = rows.map((t) => {
      const start = t.start_at ? Date.parse(t.start_at) : null;
      const end = t.end_at ? Date.parse(t.end_at) : null;
      let phase = 'tbd';
      if (start) {
        if (now < start) phase = 'upcoming';
        else if (end && now > end) phase = 'finished';
        else if (end && now >= start && now <= end) phase = 'ongoing';
        else if (!end && now >= start) phase = 'finished';
        else phase = 'ongoing';
      }
      const target = phase === 'upcoming' ? start : end || start;
      return {
        id: t.id, stage: t.stage, title: t.title, startAt: t.start_at, endAt: t.end_at,
        note: t.note, sourceUrl: t.source_url, confirmed: Boolean(t.is_confirmed),
        docTitle: t.doc_title, phase,
        daysToTarget: target ? Math.ceil((target - now) / 86400000) : null,
        msToTarget: target ? target - now : null,
      };
    });

    res.json({
      cycle,
      cycleLabel: cycleRow?.label || cycle,
      coverageNote: cycleRow?.coverage_note || null,
      now: new Date(now).toISOString(),
      events,
      note: '标为「待公布」的节点官方尚未发布具体日期，本产品不预测日期；公布后更新采集日期。',
    });
  });

  return r;
}
