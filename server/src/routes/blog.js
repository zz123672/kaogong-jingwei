import { Router } from 'express';
import { canTransitPost, POST_STATUS_LABEL } from '../services/statemachine.js';
import { isAiEnabled, chatCompletion, MODEL } from '../services/deepseek.js';

const SUMMARY_PROMPT = `你在帮用户把一篇论坛长帖压缩成要点。

铁律：
1. 只总结用户帖子本身的内容，不得补充任何关于国考/省考的规定、时间、分数、政策结论。
2. 如果帖子里有事实性主张，摘要里保留"作者称""据作者"的措辞，不要写成客观事实。
3. 输出 3-5 条要点，每条一行，以"- "开头，不加标题，不加免责声明（系统会加）。
4. 不要在摘要里做评价、给建议。`;

function ruleSummary(body) {
  const clean = String(body || '').replace(/\s+/g, ' ').trim();
  const sentences = clean.split(/(?<=[。！？!?；;])/).map((s) => s.trim()).filter((s) => s.length > 8);
  const picked = sentences.slice(0, 4);
  const text = picked.length ? picked.map((s) => `- ${s.slice(0, 90)}`).join('\n') : `- ${clean.slice(0, 120)}`;
  return text;
}

export default function blogRoutes(db) {
  const r = Router();

  const isAdminReq = (req) => (req.get('x-admin-token') || '') === (process.env.ADMIN_TOKEN || 'kaogong-admin');

  r.get('/topics', (req, res) => {
    res.json({ topics: db.prepare('SELECT * FROM topics ORDER BY zone, id').all() });
  });

  // 管理员：帖子审核列表（先审后发的出口）
  r.get('/admin/posts', (req, res) => {
    if (!isAdminReq(req)) return res.status(401).json({ error: '需要管理员令牌（x-admin-token）' });
    const status = String(req.query.status || 'pending');
    const rows = db.prepare(`
      SELECT p.*, u.nickname FROM posts p LEFT JOIN users u ON u.id = p.user_id
      WHERE p.status = ? ORDER BY p.id ASC LIMIT 100
    `).all(status);
    const stats = db.prepare('SELECT status, COUNT(*) n FROM posts GROUP BY status').all();
    res.json({
      items: rows.map((x) => ({
        id: x.id, zone: x.zone, title: x.title, body: x.body, status: x.status,
        statusLabel: POST_STATUS_LABEL[x.status], author: x.nickname || '匿名同学',
        createdAt: x.created_at, moderationNote: x.moderation_note || null,
      })),
      stats,
    });
  });

  r.get('/posts', (req, res) => {
    const { zone, topicId, mine, status } = req.query;
    const where = [];
    const params = [];
    if (mine === '1') {
      where.push('p.user_id = ?');
      params.push(req.userId);
      if (status) { where.push('p.status = ?'); params.push(String(status)); }
    } else {
      where.push("p.status = 'published'");
    }
    if (zone) { where.push('p.zone = ?'); params.push(zone); }
    if (topicId) { where.push('p.topic_id = ?'); params.push(Number(topicId)); }

    const rows = db.prepare(`
      SELECT p.*, u.nickname, t.name AS topic_name,
             (SELECT COUNT(*) FROM comments c WHERE c.post_id = p.id AND c.status = 'published') AS comment_count
      FROM posts p LEFT JOIN users u ON u.id = p.user_id LEFT JOIN topics t ON t.id = p.topic_id
      WHERE ${where.join(' AND ')}
      ORDER BY p.created_at DESC, p.id DESC LIMIT 100
    `).all(...params);

    res.json({
      items: rows.map((x) => ({
        id: x.id, zone: x.zone, title: x.title, body: x.body.slice(0, 160),
        status: x.status, statusLabel: POST_STATUS_LABEL[x.status],
        author: x.nickname || '匿名同学', isMine: x.user_id === req.userId,
        topicName: x.topic_name, commentCount: x.comment_count,
        createdAt: x.created_at, publishedAt: x.published_at,
        moderationNote: x.moderation_note || null,
      })),
      disclaimer: '以下为用户分享，非官方信息。',
    });
  });

  r.post('/posts', (req, res) => {
    const title = String(req.body?.title || '').trim();
    const body = String(req.body?.body || '').trim();
    const zone = req.body?.zone === 'province' ? 'province' : 'national';
    const asDraft = req.body?.status === 'draft';
    if (title.length < 4) return res.status(400).json({ error: '标题至少 4 个字' });
    if (body.length < 10) return res.status(400).json({ error: '正文太短了，写点具体内容吧' });

    const info = db.prepare(`
      INSERT INTO posts (user_id, zone, topic_id, title, body, status, published_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(
      req.userId, zone, req.body?.topicId || null, title.slice(0, 120), body.slice(0, 20000),
      asDraft ? 'draft' : 'pending', null
    );
    res.status(201).json({
      id: Number(info.lastInsertRowid),
      status: asDraft ? 'draft' : 'pending',
      statusLabel: asDraft ? '草稿' : '待审核',
      note: asDraft
        ? '已存为草稿，只在「我的帖子」里可见。'
        : '已提交审核。先审后发，审核通过后才会出现在交流区；审核结果可在帖子详情里看到。',
    });
  });

  r.get('/posts/:id', (req, res) => {
    const post = db.prepare(`
      SELECT p.*, u.nickname, t.name AS topic_name FROM posts p
      LEFT JOIN users u ON u.id = p.user_id LEFT JOIN topics t ON t.id = p.topic_id WHERE p.id = ?
    `).get(Number(req.params.id));
    if (!post) return res.status(404).json({ error: '帖子不存在' });

    const mine = post.user_id === req.userId;
    const admin = isAdminReq(req);
    if (post.status !== 'published' && !mine && !admin) {
      return res.status(403).json({ error: '该帖子尚未通过审核，暂不可见' });
    }

    const comments = db.prepare(`
      SELECT c.*, u.nickname FROM comments c LEFT JOIN users u ON u.id = c.user_id
      WHERE c.post_id = ? AND c.status = 'published' ORDER BY c.id
    `).all(post.id);

    res.json({
      post: {
        id: post.id, zone: post.zone, title: post.title, body: post.body, status: post.status,
        statusLabel: POST_STATUS_LABEL[post.status], author: post.nickname || '匿名同学',
        isMine: mine, topicName: post.topic_name,
        summary: post.summary, summaryMeta: post.summary_meta ? JSON.parse(post.summary_meta) : null,
        moderationNote: post.moderation_note || null,
        createdAt: post.created_at, publishedAt: post.published_at,
      },
      comments: comments.map((c) => ({
        id: c.id, body: c.body, author: c.nickname || '匿名同学', createdAt: c.created_at, isMine: c.user_id === req.userId,
      })),
      disclaimer: '以下为用户分享，非官方信息，不构成报考建议。',
    });
  });

  r.patch('/posts/:id', (req, res) => {
    const post = db.prepare('SELECT * FROM posts WHERE id = ?').get(Number(req.params.id));
    if (!post) return res.status(404).json({ error: '帖子不存在' });
    const admin = isAdminReq(req);
    const to = String(req.body?.status || '');

    // 作者修改草稿内容后重新提交
    if (!admin && post.user_id === req.userId && post.status === 'draft' && (req.body?.title || req.body?.body)) {
      const title = String(req.body?.title ?? post.title).trim();
      const body = String(req.body?.body ?? post.body).trim();
      if (title.length < 4) return res.status(400).json({ error: '标题至少 4 个字' });
      if (body.length < 10) return res.status(400).json({ error: '正文太短了' });
      db.prepare('UPDATE posts SET title = ?, body = ?, moderation_note = NULL WHERE id = ?')
        .run(title.slice(0, 120), body.slice(0, 20000), post.id);
      if (!to) return res.json({ ok: true, status: post.status, statusLabel: POST_STATUS_LABEL[post.status] });
      const after = db.prepare('SELECT status FROM posts WHERE id = ?').get(post.id);
      const chk = canTransitPost(after.status, to, { isAdmin: admin });
      if (!chk.ok) return res.status(409).json({ error: chk.reason });
      db.prepare('UPDATE posts SET status = ? WHERE id = ?').run(to, post.id);
      return res.json({ ok: true, status: to, statusLabel: POST_STATUS_LABEL[to] });
    }

    const check = canTransitPost(post.status, to, { isAdmin: admin });
    if (!check.ok) return res.status(409).json({ error: check.reason });
    if (!admin && post.user_id !== req.userId) return res.status(403).json({ error: '只能操作自己的帖子' });

    const note = req.body?.moderationNote ? String(req.body.moderationNote).slice(0, 500) : null;
    db.prepare(`
      UPDATE posts SET status = ?,
        published_at = CASE WHEN ? = 'published' THEN COALESCE(published_at, ?) ELSE published_at END,
        moderated_at = CASE WHEN ? IN ('published','blocked') THEN datetime('now') ELSE moderated_at END,
        moderation_note = COALESCE(?, moderation_note)
      WHERE id = ?
    `).run(to, to, new Date().toISOString(), to, note, post.id);

    res.json({ ok: true, status: to, statusLabel: POST_STATUS_LABEL[to], moderationNote: note });
  });

  /**
   * 删除帖子：只有作者本人或管理员可删。
   * 评论由外键 ON DELETE CASCADE 一并清掉，不留孤儿数据。
   * 已发布的内容也允许作者删除——「能删」是完成度要求的一部分，不做软删以免留下用户以为还在的假象。
   */
  r.delete('/posts/:id', (req, res) => {
    const post = db.prepare('SELECT id, user_id, title FROM posts WHERE id = ?').get(Number(req.params.id));
    if (!post) return res.status(404).json({ error: '帖子不存在' });

    const admin = isAdminReq(req);
    if (!admin && post.user_id !== req.userId) {
      return res.status(403).json({ error: '只能删除自己的帖子' });
    }

    db.prepare('DELETE FROM posts WHERE id = ?').run(post.id);
    res.json({ ok: true, deletedId: post.id });
  });

  r.post('/posts/:id/comments', (req, res) => {
    const body = String(req.body?.body || '').trim();
    if (body.length < 2) return res.status(400).json({ error: '评论太短了' });
    const post = db.prepare('SELECT id, status FROM posts WHERE id = ?').get(Number(req.params.id));
    if (!post || post.status !== 'published') return res.status(404).json({ error: '帖子尚未通过审核或不存在' });
    const info = db.prepare('INSERT INTO comments (post_id, user_id, body) VALUES (?, ?, ?)')
      .run(post.id, req.userId, body.slice(0, 2000));
    res.status(201).json({ id: Number(info.lastInsertRowid) });
  });

  // ---------- 帖子摘要（AI 或规则） ----------
  r.post('/posts/:id/summary', async (req, res) => {
    const post = db.prepare('SELECT * FROM posts WHERE id = ?').get(Number(req.params.id));
    if (!post) return res.status(404).json({ error: '帖子不存在' });

    let summary;
    let meta;
    if (isAiEnabled()) {
      try {
        const out = await chatCompletion([
          { role: 'system', content: SUMMARY_PROMPT },
          { role: 'user', content: `帖子标题：${post.title}\n\n正文：\n${post.body.slice(0, 6000)}` },
        ], { temperature: 0.3, maxTokens: 500 });
        summary = out.content.trim();
        meta = { engine: 'deepseek', model: MODEL, at: new Date().toISOString() };
      } catch (err) {
        summary = ruleSummary(post.body);
        meta = { engine: 'rule', at: new Date().toISOString(), fallbackReason: err.code || String(err.status || 'network') };
      }
    } else {
      summary = ruleSummary(post.body);
      meta = { engine: 'rule', at: new Date().toISOString(), fallbackReason: 'AI_NOT_CONFIGURED' };
    }

    db.prepare('UPDATE posts SET summary = ?, summary_meta = ? WHERE id = ?').run(summary, JSON.stringify(meta), post.id);
    res.json({
      summary,
      meta,
      label: '基于用户原帖，非官方信息',
      note: '摘要只压缩作者本人的表述，不生成任何考公事实结论。',
    });
  });

  return r;
}
