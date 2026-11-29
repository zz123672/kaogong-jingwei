import { Router } from 'express';

export default function todosRoutes(db) {
  const r = Router();

  r.get('/todos', (req, res) => {
    const rows = db.prepare(`
      SELECT t.*, e.stage, e.source_url FROM todos t
      LEFT JOIN timeline_events e ON e.id = t.timeline_event_id
      WHERE t.user_id = ? ORDER BY t.done, COALESCE(t.due_at, '9999') ASC, t.id
    `).all(req.userId);
    res.json({
      items: rows.map((x) => ({
        id: x.id, title: x.title, dueAt: x.due_at, done: Boolean(x.done), doneAt: x.done_at,
        stage: x.stage, cycleCode: x.cycle_code, timelineEventId: x.timeline_event_id,
        sourceUrl: x.source_url, createdAt: x.created_at,
      })),
      stats: {
        total: rows.length,
        done: rows.filter((x) => x.done).length,
      },
    });
  });

  r.post('/todos', (req, res) => {
    const title = String(req.body?.title || '').trim();
    if (!title) return res.status(400).json({ error: '待办内容不能为空' });
    try {
      const info = db.prepare(`
        INSERT INTO todos (user_id, cycle_code, timeline_event_id, title, due_at) VALUES (?, ?, ?, ?, ?)
      `).run(req.userId, req.body?.cycleCode || 'gk2027', req.body?.timelineEventId ?? null, title, req.body?.dueAt ?? null);
      res.status(201).json({ id: Number(info.lastInsertRowid) });
    } catch (e) {
      if (String(e.message).includes('UNIQUE')) return res.status(409).json({ error: '这条待办已经生成过了' });
      throw e;
    }
  });

  // 从官方时间节点一键生成待办（只取已公布的节点）
  r.post('/todos/from-timeline', (req, res) => {
    const cycle = req.body?.cycle || 'gk2027';
    const events = db.prepare(`
      SELECT * FROM timeline_events WHERE cycle_code = ? AND is_confirmed = 1 ORDER BY sort_order
    `).all(cycle);
    const ins = db.prepare(`
      INSERT INTO todos (user_id, cycle_code, timeline_event_id, title, due_at)
      VALUES (?, ?, ?, ?, ?)
      ON CONFLICT(user_id, timeline_event_id, title) DO NOTHING
    `);
    let added = 0;
    for (const e of events) {
      const title = `${e.stage}：${e.title}`;
      const due = e.end_at || e.start_at;
      const info = ins.run(req.userId, cycle, e.id, title, due);
      added += info.changes;
    }
    res.json({ added, total: events.length, note: '「待公布」的节点没有具体日期，不会生成待办，等官方公布后再生成。' });
  });

  r.patch('/todos/:id', (req, res) => {
    const done = req.body?.done ? 1 : 0;
    const info = db.prepare(`
      UPDATE todos SET done = ?, done_at = CASE WHEN ? = 1 THEN datetime('now') ELSE NULL END
      WHERE id = ? AND user_id = ?
    `).run(done, done, Number(req.params.id), req.userId);
    if (!info.changes) return res.status(404).json({ error: '待办不存在' });
    res.json({ ok: true, done: Boolean(done) });
  });

  r.delete('/todos/:id', (req, res) => {
    const info = db.prepare('DELETE FROM todos WHERE id = ? AND user_id = ?').run(Number(req.params.id), req.userId);
    if (!info.changes) return res.status(404).json({ error: '待办不存在' });
    res.json({ ok: true });
  });

  return r;
}
