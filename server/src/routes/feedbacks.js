import { Router } from 'express';
import { canTransitFeedback, FEEDBACK_FLOW } from '../services/statemachine.js';

const TARGET_TYPES = ['position', 'cutoff', 'province_score', 'timeline', 'policy', 'other'];
const KINDS = ['信息有误', '信息过期', '缺少原文链接', '分类/筛选不对', '其他'];

export default function feedbackRoutes(db) {
  const r = Router();

  const isAdmin = (req) => (req.get('x-admin-token') || '') === (process.env.ADMIN_TOKEN || 'kaogong-admin');

  r.post('/feedbacks', (req, res) => {
    const { targetType = 'other', targetId = null, targetLabel = null, kind, content } = req.body || {};
    if (!TARGET_TYPES.includes(targetType)) return res.status(400).json({ error: '反馈对象类型不合法' });
    if (!KINDS.includes(kind)) return res.status(400).json({ error: '请选择反馈类型' });
    const text = String(content || '').trim();
    if (text.length < 5) return res.status(400).json({ error: '请把问题说清楚一点（至少 5 个字）' });

    const info = db.prepare(`
      INSERT INTO feedbacks (user_id, target_type, target_id, target_label, kind, content)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(req.userId, targetType, targetId ? Number(targetId) : null, targetLabel, kind, text.slice(0, 1000));

    res.status(201).json({
      id: Number(info.lastInsertRowid),
      status: '待处理',
      note: '反馈已提交，处理进度会在这个条目下方和「我的反馈」里同步显示。',
    });
  });

  r.get('/feedbacks/mine', (req, res) => {
    const rows = db.prepare('SELECT * FROM feedbacks WHERE user_id = ? ORDER BY id DESC').all(req.userId);
    res.json({ items: rows, flow: FEEDBACK_FLOW });
  });

  // 站内可见：任意用户都能看到某个数据条目被反馈过什么、处理到哪一步
  r.get('/feedbacks/for', (req, res) => {
    const { targetType, targetId } = req.query;
    if (!targetType || !targetId) return res.status(400).json({ error: '缺少参数' });
    const rows = db.prepare(`
      SELECT id, kind, content, status, admin_note, created_at, updated_at FROM feedbacks
      WHERE target_type = ? AND target_id = ? ORDER BY id DESC
    `).all(targetType, Number(targetId));
    res.json({ items: rows, flow: FEEDBACK_FLOW });
  });

  // ---------- 管理员 ----------
  r.get('/admin/feedbacks', (req, res) => {
    if (!isAdmin(req)) return res.status(401).json({ error: '需要管理员令牌（请求头 x-admin-token）' });
    const status = req.query.status;
    const rows = db.prepare(`
      SELECT f.*, u.nickname FROM feedbacks f LEFT JOIN users u ON u.id = f.user_id
      ${status ? 'WHERE f.status = ?' : ''}
      ORDER BY CASE f.status WHEN '待处理' THEN 0 WHEN '已采纳' THEN 1 ELSE 2 END, f.id DESC
    `).all(...(status ? [status] : []));
    const stats = db.prepare('SELECT status, COUNT(*) n FROM feedbacks GROUP BY status').all();
    res.json({ items: rows, stats, flow: FEEDBACK_FLOW });
  });

  r.patch('/admin/feedbacks/:id', (req, res) => {
    if (!isAdmin(req)) return res.status(401).json({ error: '需要管理员令牌（请求头 x-admin-token）' });
    const row = db.prepare('SELECT * FROM feedbacks WHERE id = ?').get(Number(req.params.id));
    if (!row) return res.status(404).json({ error: '反馈不存在' });
    const to = String(req.body?.status || '');
    const check = canTransitFeedback(row.status, to);
    if (!check.ok) return res.status(409).json({ error: check.reason });
    db.prepare(`UPDATE feedbacks SET status = ?, admin_note = COALESCE(?, admin_note), updated_at = datetime('now') WHERE id = ?`)
      .run(to, req.body?.adminNote ?? null, row.id);
    res.json({ ok: true, status: to });
  });

  return r;
}
