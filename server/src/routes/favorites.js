import { Router } from 'express';
import { FAVORITE_FLOW, FAVORITE_DESC, canTransitFavorite } from '../services/statemachine.js';

export default function favoritesRoutes(db) {
  const r = Router();

  const listSql = `
    SELECT f.*, p.dept_name, p.bureau, p.position_name, p.position_code, p.headcount, p.education,
           p.major_raw, p.work_location, p.source_url, p.data_status
    FROM favorites f JOIN positions p ON p.id = f.position_id
    WHERE f.user_id = ? ORDER BY f.updated_at DESC
  `;
  const mapRow = (row) => ({
    id: row.id,
    positionId: row.position_id,
    status: row.status,
    note: row.note,
    history: JSON.parse(row.history || '[]'),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    position: {
      id: row.position_id, deptName: row.dept_name, bureau: row.bureau, positionName: row.position_name,
      positionCode: row.position_code, headcount: row.headcount, education: row.education,
      majorRaw: row.major_raw, workLocation: row.work_location, sourceUrl: row.source_url, dataStatus: row.data_status,
    },
  });

  r.get('/favorites', (req, res) => {
    const rows = db.prepare(listSql).all(req.userId);
    res.json({
      items: rows.map(mapRow),
      flow: FAVORITE_FLOW.map((s) => ({ status: s, desc: FAVORITE_DESC[s] })),
      note: '状态只能按顺序前进，不能回退；错过截止时间可直接置为「已截止」。每一次状态变更都会留痕。',
    });
  });

  r.post('/favorites', (req, res) => {
    const positionId = Number(req.body?.positionId);
    if (!positionId) return res.status(400).json({ error: '缺少职位 ID' });
    const pos = db.prepare('SELECT id FROM positions WHERE id = ?').get(positionId);
    if (!pos) return res.status(404).json({ error: '职位不存在' });
    const exists = db.prepare('SELECT id FROM favorites WHERE user_id = ? AND position_id = ?').get(req.userId, positionId);
    if (exists) return res.status(409).json({ error: '已经收藏过了', id: exists.id });
    const history = JSON.stringify([{ status: '待报名', at: new Date().toISOString(), by: 'user' }]);
    const info = db.prepare(`
      INSERT INTO favorites (user_id, position_id, status, history) VALUES (?, ?, '待报名', ?)
    `).run(req.userId, positionId, history);
    res.status(201).json({ id: Number(info.lastInsertRowid), status: '待报名' });
  });

  r.patch('/favorites/:id', (req, res) => {
    const id = Number(req.params.id);
    const row = db.prepare('SELECT * FROM favorites WHERE id = ? AND user_id = ?').get(id, req.userId);
    if (!row) return res.status(404).json({ error: '收藏不存在' });
    const to = String(req.body?.status || '');
    if (!FAVORITE_FLOW.includes(to)) return res.status(400).json({ error: '状态不合法' });

    const check = canTransitFavorite(row.status, to);
    if (!check.ok) return res.status(409).json({ error: check.reason, from: row.status, to });

    const history = JSON.parse(row.history || '[]');
    history.push({ status: to, at: new Date().toISOString(), by: 'user' });
    db.prepare(`UPDATE favorites SET status = ?, note = COALESCE(?, note), history = ?, updated_at = datetime('now') WHERE id = ?`)
      .run(to, req.body?.note ?? null, JSON.stringify(history), id);
    res.json({ ok: true, status: to, history });
  });

  r.delete('/favorites/:id', (req, res) => {
    const info = db.prepare('DELETE FROM favorites WHERE id = ? AND user_id = ?').run(Number(req.params.id), req.userId);
    if (!info.changes) return res.status(404).json({ error: '收藏不存在' });
    res.json({ ok: true });
  });

  return r;
}
