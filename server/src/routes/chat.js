import { Router } from 'express';
import crypto from 'node:crypto';
import { retrievePolicy, dedupeSources, buildContext } from '../services/retrieval.js';
import { composeAnswer, buildFooter, createTailBuffer } from '../services/guard.js';
import { chatStream, isAiEnabled, MODEL } from '../services/deepseek.js';

const SYSTEM_PROMPT = `你是「考公信息助手」的政策解读模块，服务对象是准备国考/省考的在校大学生。

铁律（违反即失败）：
1. 只能依据用户消息中给出的【原文N】回答。原文没有写到的内容，必须直接说「已收录的原文里没有这一条」，禁止用常识、经验或往年惯例补全。
2. 不得输出任何链接、文件名或条款编号，出处由系统自动追加。
3. 不得自己写"仅供参考""以原文为准""免责声明"之类的话，系统会自动追加，你写了也会被删掉。
4. 先给结论（1-3 句），再给依据：引用原文关键句时尽量照抄原文措辞，不要润色成自己的话。
5. 涉及"我能不能报某个职位"时，只说明原文规定的条件，并提示用户去「职位匹配」按简章原文核对，不要替招录机关下结论。
6. 遇到身份认定类问题（应届生、基层经历），把原文的判断要件拆成清单，让用户自己对照，不要直接替他判定。

语气：简洁、可信、不用营销话术，不用感叹号。`;

function sse(res) {
  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  if (res.flushHeaders) res.flushHeaders();
  let closed = false;
  res.on('close', () => { closed = true; });
  return {
    send(event, data) {
      if (closed) return false;
      res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
      return true;
    },
    end() { if (!closed) res.end(); },
    get closed() { return closed; },
  };
}

const digest = (s) => crypto.createHash('sha256').update(String(s)).digest('hex').slice(0, 16);

export default function chatRoutes(db) {
  const r = Router();

  const insertLog = db.prepare(`
    INSERT INTO ai_logs (user_id, route, engine, model, input_digest, output_digest, sources_json, disclaimer, latency_ms)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const insertQa = db.prepare(`
    INSERT INTO qa_history (user_id, question, answer, engine, sources_json, disclaimer)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  const saveQa = (userId, question, answer, engine, sources, disclaimer) => {
    try {
      return Number(insertQa.run(
        userId, question.slice(0, 500), String(answer || '').slice(0, 20000),
        engine, JSON.stringify(sources || []), String(disclaimer || '').slice(0, 4000),
      ).lastInsertRowid);
    } catch (e) {
      console.error('[chat] save qa failed:', e.message);
      return null;
    }
  };

  // ---------- 我的提问历史（持久化，按用户隔离） ----------
  r.get('/chat/history', (req, res) => {
    const rows = db.prepare(`
      SELECT * FROM qa_history WHERE user_id = ? ORDER BY id DESC LIMIT 30
    `).all(req.userId);
    res.json({
      items: rows.map((x) => ({
        id: x.id, question: x.question, answer: x.answer, engine: x.engine,
        sources: x.sources_json ? JSON.parse(x.sources_json) : [],
        disclaimer: x.disclaimer, helpful: x.helpful, createdAt: x.created_at,
      })),
    });
  });

  r.post('/chat/history/:id/helpful', (req, res) => {
    const helpful = req.body?.helpful === true ? 1 : req.body?.helpful === false ? 0 : null;
    if (helpful === null) return res.status(400).json({ error: 'helpful 必须是 true 或 false' });
    const info = db.prepare('UPDATE qa_history SET helpful = ? WHERE id = ? AND user_id = ?')
      .run(helpful, Number(req.params.id), req.userId);
    if (!info.changes) return res.status(404).json({ error: '记录不存在' });
    res.json({ ok: true, helpful: Boolean(helpful) });
  });

  /** 删除单条提问记录（含回答与出处） */
  r.delete('/chat/history/:id', (req, res) => {
    const info = db.prepare('DELETE FROM qa_history WHERE id = ? AND user_id = ?')
      .run(Number(req.params.id), req.userId);
    if (!info.changes) return res.status(404).json({ error: '记录不存在' });
    res.json({ ok: true });
  });

  /**
   * 清空提问历史。
   * 必须带 confirm=1：误触删除是不可逆的，接口这一层再挡一次。
   */
  r.delete('/chat/history', (req, res) => {
    if (req.query?.confirm !== '1') {
      return res.status(400).json({ error: '需要显式确认（confirm=1）才能清空' });
    }
    const info = db.prepare('DELETE FROM qa_history WHERE user_id = ?').run(req.userId);
    res.json({ ok: true, deleted: info.changes });
  });

  // 热门问题（首页用；answers 由检索实时生成，不预置结论）
  r.get('/chat/examples', (req, res) => {
    res.json({
      examples: [
        { q: '我是2026年毕业的，没签工作，档案还在学校，算应届生吗？', tag: '应届生身份' },
        { q: '在私企工作两年算基层工作经历吗？从什么时候开始算？', tag: '基层经历' },
        { q: '报考指南里说的"基层工作经历"有哪些情形不计入？', tag: '基层经历' },
        { q: '留学回国人员能以应届生身份报考吗？', tag: '应届生身份' },
        { q: '报名之后还能改报其他职位吗？截止到什么时候？', tag: '报名流程' },
        { q: '2026年度国考市地级职位的合格线是多少？', tag: '合格线' },
        { q: '浙江省考行政执法类职位的合格分数线怎么划的？', tag: '省考' },
        { q: '服务基层项目人员服务期内被借调，时间算不算服务年限？', tag: '基层项目' },
      ],
      aiEnabled: isAiEnabled(),
      model: MODEL,
    });
  });

  // ---------- 政策解读（流式） ----------
  r.post('/chat', async (req, res) => {
    const question = String(req.body?.question || '').trim();
    if (question.length < 2) return res.status(400).json({ error: '问题太短了，多写几个字吧' });
    if (question.length > 500) return res.status(400).json({ error: '问题请控制在 500 字以内' });

    const started = Date.now();
    const hits = retrievePolicy(db, question, { limit: 4 });
    const sources = dedupeSources(hits).map((s) => ({
      short: s.short, title: s.title, url: s.url, publisher: s.publisher, published_at: s.published_at, collected_at: s.fetched_at, coverage: s.coverage,
    }));

    const out = sse(res);

    // 检索不到依据：直接拒答，不给幻觉留口子
    if (!hits.length) {
      const text = '已收录的官方原文（2027年度国考公告、报考指南，以及历年合格线公告、浙江省考公告）里，没有检索到能支撑这个问题的条款。\n\n为避免给你错误结论，这里不做推测。你可以换个说法再问一次，或者直接查阅原文。';
      out.send('meta', { engine: 'none', sources: [], aiEnabled: isAiEnabled(), model: MODEL });
      out.send('token', { text });
      const note = '本题未检索到官方原文依据，因此不生成解读。';
      out.send('disclaimer', { text: '', note });
      const qaId = saveQa(req.userId, question, text, 'none', [], '');
      out.send('saved', { id: qaId });
      out.send('done', { engine: 'none', latencyMs: Date.now() - started, logged: false });
      out.end();
      return;
    }

    out.send('meta', {
      engine: isAiEnabled() ? 'deepseek' : 'retrieval',
      model: MODEL,
      aiEnabled: isAiEnabled(),
      sources,
      notice: isAiEnabled() ? null : '服务端未配置 DEEPSEEK_API_KEY，本次不生成 AI 解读，直接给你官方原文摘录。',
    });

    // ---------- 降级模式：原文摘录（不做任何解读） ----------
    if (!isAiEnabled()) {
      const body = [
        '当前服务端未配置 AI 解读（DEEPSEEK_API_KEY），下面直接给出检索到的官方原文，未做改写与解读。',
        '',
        ...hits.slice(0, 3).map((h, i) => `【原文${i + 1}】${h.source.title}｜${h.heading}\n${h.content}`).flatMap((t, i) => (i ? ['---', t] : [t])),
        '',
        '以上为原文照录。如需 AI 解读，请由管理员在服务端配置 DEEPSEEK_API_KEY。',
      ].join('\n');
      for (const piece of body.match(/[\s\S]{1,60}/g) || [body]) {
        out.send('token', { text: piece });
      }
      const footer = buildFooter(sources);
      out.send('disclaimer', { text: footer });
      insertLog.run(req.userId, 'chat', 'retrieval', null, digest(question), digest(body), JSON.stringify(sources), footer, Date.now() - started);
      const qaId = saveQa(req.userId, question, body, 'retrieval', sources, footer);
      out.send('saved', { id: qaId });
      out.send('done', { engine: 'retrieval', latencyMs: Date.now() - started, logged: true });
      out.end();
      return;
    }

    // ---------- DeepSeek 流式 ----------
    const messages = [
      { role: 'system', content: SYSTEM_PROMPT },
      {
        role: 'user',
        content: `【用户问题】${question}\n\n【可引用的官方原文】\n${buildContext(hits)}`,
      },
    ];

    let acc = '';
    const tail = createTailBuffer(300);
    try {
      const stream = await chatStream(messages);
      for await (const chunk of stream) {
        if (out.closed) break;
        const delta = chunk.choices?.[0]?.delta?.content || '';
        if (!delta) continue;
        acc += delta;
        const safe = tail.push(delta);
        if (safe) out.send('token', { text: safe });
      }
      const rest = tail.flush();
      if (rest) out.send('token', { text: rest });
    } catch (err) {
      console.error('[chat] deepseek error:', err.message);
      out.send('error', {
        message: 'AI 解读服务暂时不可用（' + (err.status ? `HTTP ${err.status}` : err.code || '网络错误') + '），已保留检索到的原文依据，请参考上方出处。',
      });
      const footer = buildFooter(sources);
      out.send('disclaimer', { text: footer });
      out.send('done', { engine: 'deepseek', error: true, latencyMs: Date.now() - started, logged: false });
      out.end();
      return;
    }

    // 强制声明（由后端生成，模型无法省略或改写）
    const footer = buildFooter(sources);
    out.send('disclaimer', { text: footer });

    const composed = composeAnswer(acc, sources);
    insertLog.run(req.userId, 'chat', 'deepseek', MODEL, digest(question), digest(composed.content), JSON.stringify(sources), footer, Date.now() - started);
    const qaId = saveQa(req.userId, question, acc, 'deepseek', sources, footer);
    out.send('saved', { id: qaId });
    out.send('done', { engine: 'deepseek', latencyMs: Date.now() - started, logged: true, chars: acc.length });
    out.end();
  });

  // ---------- 非流式（便于测试 / 第三方调用） ----------
  r.post('/chat/sync', async (req, res) => {
    const question = String(req.body?.question || '').trim();
    if (question.length < 2) return res.status(400).json({ error: '问题太短了' });
    const hits = retrievePolicy(db, question, { limit: 4 });
    const sources = dedupeSources(hits).map((s) => ({
      short: s.short, title: s.title, url: s.url, publisher: s.publisher, published_at: s.published_at, collected_at: s.fetched_at,
    }));
    if (!hits.length) {
      const message = '已收录的官方原文中没有检索到依据，为避免误导不做回答。';
      const qaId = saveQa(req.userId, question, message, 'none', [], '');
      return res.json({ answer: null, sources: [], engine: 'none', message, qaId });
    }
    if (!isAiEnabled()) {
      const body = hits.map((h, i) => `【原文${i + 1}】${h.source.title}｜${h.heading}\n${h.content}`).join('\n\n');
      const composed = composeAnswer(`${body}\n\n（未配置 DEEPSEEK_API_KEY，以上为原文照录，未做解读。）`, sources);
      const qaId = saveQa(req.userId, question, composed.content, 'retrieval', sources, composed.disclaimer);
      return res.json({ answer: composed.content, sources, engine: 'retrieval', disclaimer: composed.disclaimer, qaId });
    }
    const { chatCompletion } = await import('../services/deepseek.js');
    const messages = [
      { role: 'system', content: SYSTEM_PROMPT },
      { role: 'user', content: `【用户问题】${question}\n\n【可引用的官方原文】\n${buildContext(hits)}` },
    ];
    const out = await chatCompletion(messages);
    const composed = composeAnswer(out.content, sources);
    const qaId = saveQa(req.userId, question, out.content, 'deepseek', sources, composed.disclaimer);
    res.json({ answer: composed.content, sources, engine: 'deepseek', model: out.model, disclaimer: composed.disclaimer, qaId });
  });

  return r;
}
