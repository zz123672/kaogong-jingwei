import { Router } from 'express';
import { runRuleMatch, evidenceOf } from '../services/matcher.js';
import { isAiEnabled, chatCompletion, MODEL } from '../services/deepseek.js';

const LIMITS = { ok: 120, pending: 60, no: 30 };
// AI 复核节奏：每批 16 条、最多 4 批（64 条），单批失败即停，避免整页匹配拖到几十秒
const AI_BATCH_SIZE = 16;
const AI_MAX_BATCHES = 4;

const AI_REFINE_PROMPT = `你在做「职位专业条件复核」。只做一件事：判断用户的专业是否落在职位要求的专业范围内。

规则：
- 只有原文明确写了"专业不限"，或原文列出的专业（含一级门类/二级大类）明确覆盖用户专业时，才输出 "ok"。
- 拿不准一律输出 "pending"。你没有权力判定"不能报"。
- 不要发表任何关于政策、竞争、录取的建议。
- 只输出 JSON 数组，不要输出别的文字。元素格式：{"code":"职位代码","verdict":"ok"|"pending","reason":"不超过40字，说明原文里的哪几个字支持这个判断"}`;

function mapResult(row) {
  return {
    positionId: row.id,
    positionCode: row.position_code,
    deptName: row.dept_name,
    bureau: row.bureau,
    positionName: row.position_name,
    headcount: row.headcount,
    education: row.education,
    political: row.political,
    grassroots: row.grassroots,
    freshGradRule: row.fresh_grad_rule,
    workLocation: row.work_location,
    majorRaw: row.major_raw,
    bucket: row.bucket,
    reasons: row.reasons,
    evidence: row.evidence,
    sourceUrl: row.source_url,
  };
}

export default function matchRoutes(db) {
  const r = Router();

  const getProfile = db.prepare('SELECT * FROM profiles WHERE user_id = ?');

  r.post('/match', async (req, res) => {
    const profile = getProfile.get(req.userId);
    if (!profile || !profile.education || !profile.major || !profile.political || !profile.fresh_grad) {
      return res.status(400).json({
        error: '请先在「我的条件」里填写学历、专业、政治面貌和应届身份，再运行匹配。',
        needProfile: true,
      });
    }

    const cycleCode = req.body?.cycle || 'gk2027';
    let result = runRuleMatch(db, profile, { cycleCode });
    let engine = 'rule';
    let aiNote = null;
    let aiPromotedItems = [];

    // ---------- DeepSeek 复核（只放宽，不否决） ----------
    // 待确认可能有上千条，逐条问模型不现实。按规则引擎的排序取最靠前的若干批，
    // 每批独立请求，任一批失败就停下并如实说明「复核到第几条」，不假装全部复核过。
    if (isAiEnabled() && result.pending.length) {
      const queue = result.pending.slice(0, AI_BATCH_SIZE * AI_MAX_BATCHES);
      let reviewed = 0;
      let promoted = 0;
      let failed = false;
      let errorMsg = '';

      for (let i = 0; i < queue.length; i += AI_BATCH_SIZE) {
        const batch = queue.slice(i, i + AI_BATCH_SIZE);
        const lines = batch.map((x) => `职位代码 ${x.position.position_code}｜职位：${x.position.position_name}｜专业要求原文：${x.position.major_raw}`).join('\n');
        try {
          const out = await chatCompletion([
            { role: 'system', content: AI_REFINE_PROMPT },
            { role: 'user', content: `用户专业：${profile.major}\n用户学历：${profile.education}\n\n待复核职位：\n${lines}` },
          ], { temperature: 0, maxTokens: 1200 });
          const jsonText = (out.content.match(/\[[\s\S]*\]/) || [])[0];
          const arr = jsonText ? JSON.parse(jsonText) : [];
          const byCode = new Map(arr.map((x) => [String(x.code), x]));
          for (const x of batch) {
            const j = byCode.get(x.position.position_code);
            if (!j) continue;
            x.reasons = [`AI 复核：${j.reason}`];
            x.aiReviewed = true;
            reviewed += 1;
            if (j.verdict === 'ok') {
              x.bucket = 'ok';
              x.confidence = 0.7;
              result.ok.push(x);
              result.counts.ok += 1;
              result.counts.pending -= 1;
              promoted += 1;
            }
          }
        } catch (err) {
          console.warn('[match] AI refine stopped:', err.message);
          failed = true;
          errorMsg = err.code || (err.status ? `HTTP ${err.status}` : '网络错误');
          break;
        }
      }

      // 被 AI 提为「可报」的，从待确认里摘掉；顺序沿用原排序
      if (promoted) {
        const moved = new Set(result.ok.filter((x) => x.aiReviewed && x.bucket === 'ok').map((x) => x.position.id));
        result.pending = result.pending.filter((x) => !moved.has(x.position.id));
        // 放宽进来的条目不排在「可报」末尾被截断，仍按招录人数排序后一起展示
        result.ok.sort((a, b) => (b.position.headcount || 0) - (a.position.headcount || 0));
      }

      if (reviewed) {
        engine = 'rule+deepseek';
        aiPromotedItems = result.ok
          .filter((x) => x.aiReviewed && x.bucket === 'ok')
          .map((x) => ({ positionId: x.position.id, deptName: x.position.dept_name, positionName: x.position.position_name, headcount: x.position.headcount, reason: x.reasons[0] }));
        const scope = queue.length < result.counts.pending + reviewed
          ? `（待确认共 ${result.counts.pending + promoted} 条，按匹配度取了最靠前的 ${queue.length} 条送审）`
          : '';
        aiNote = failed
          ? `DeepSeek 复核了 ${reviewed} 条「待确认」职位后中断（${errorMsg}），其中 ${promoted} 条确认为符合。剩下的仍在「待确认」里，可以用规则结果先看。`
          : `DeepSeek 逐条比对了专业要求原文，复核 ${reviewed} 条「待确认」职位${scope}，其中 ${promoted} 条确认为专业符合、放宽为「可报」。AI 只能放宽、不能否决，每条判断都附简章原文片段。`;
      } else {
        aiNote = 'AI 复核暂时不可用（' + (errorMsg || '未返回结果') + '），本次结果仅由规则引擎产出。';
      }
    }

    const summary = `在 ${result.totalCandidates} 个职位中，规则引擎判定：可报 ${result.counts.ok} 个、待确认 ${result.counts.pending} 个、不可报 ${result.counts.no} 个。`;

    const runId = db.transaction(() => {
      const info = db.prepare(`
        INSERT INTO match_runs (user_id, cycle_code, engine, model, candidate_count, ok_count, pending_count, no_count, summary, profile_snapshot)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        req.userId, cycleCode, engine, isAiEnabled() ? MODEL : null,
        result.totalCandidates, result.counts.ok, result.counts.pending, result.counts.no,
        summary, JSON.stringify(profile)
      );
      const rid = Number(info.lastInsertRowid);
      const ins = db.prepare(`
        INSERT INTO match_results (run_id, position_id, bucket, reason, evidence, source_url, confidence)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `);
      const all = [...result.ok, ...result.pending, ...result.no];
      for (const x of all) {
        ins.run(rid, x.position.id, x.bucket, x.reasons.join('；'), evidenceOf(x.position), x.position.source_url, x.confidence);
      }
      return rid;
    })();

    // 只回传展示用的部分，避免响应过大
    result.ok = result.ok.slice(0, LIMITS.ok);
    result.pending = result.pending.slice(0, LIMITS.pending);
    result.no = result.no.slice(0, LIMITS.no);

    res.json({
      runId,
      engine,
      model: isAiEnabled() ? MODEL : null,
      aiEnabled: isAiEnabled(),
      aiNote,
      aiPromoted: aiPromotedItems.slice(0, 10),
      summary,
      counts: result.counts,
      totalCandidates: result.totalCandidates,
      ok: result.ok.map((x) => ({ ...mapResult({ ...x.position, ...x }), reasons: x.reasons, evidence: evidenceOf(x.position) })),
      pending: result.pending.map((x) => ({ ...mapResult({ ...x.position, ...x }), reasons: x.reasons, evidence: evidenceOf(x.position) })),
      no: result.no.map((x) => ({ ...mapResult({ ...x.position, ...x }), reasons: x.reasons, evidence: evidenceOf(x.position) })),
      method: '规则引擎先按学历/政治面貌/基层年限/应届身份做硬条件判定；专业只做命中判断，未命中一律进「待确认」，不判死。AI 复核只能把「待确认」放宽为「可报」，不能把职位否决。',
    });
  });

  r.get('/match/latest', (req, res) => {
    const run = db.prepare('SELECT * FROM match_runs WHERE user_id = ? ORDER BY id DESC LIMIT 1').get(req.userId);
    if (!run) return res.json({ run: null, items: [] });
    const items = db.prepare(`
      SELECT mr.*, p.* FROM match_results mr JOIN positions p ON p.id = mr.position_id
      WHERE mr.run_id = ? ORDER BY CASE mr.bucket WHEN 'ok' THEN 0 WHEN 'pending' THEN 1 ELSE 2 END, p.headcount DESC
    `).all(run.id).map((row) => ({
      positionId: row.position_id, positionCode: row.position_code, deptName: row.dept_name,
      bureau: row.bureau, positionName: row.position_name, headcount: row.headcount,
      education: row.education, political: row.political, grassroots: row.grassroots,
      freshGradRule: row.fresh_grad_rule, workLocation: row.work_location, majorRaw: row.major_raw,
      bucket: row.bucket, reasons: (row.reason || '').split('；').filter(Boolean),
      evidence: row.evidence, sourceUrl: row.source_url, confidence: row.confidence,
    }));
    res.json({ run, items });
  });

  r.get('/match/runs', (req, res) => {
    const runs = db.prepare('SELECT * FROM match_runs WHERE user_id = ? ORDER BY id DESC LIMIT 20').all(req.userId);
    res.json({ runs });
  });

  return r;
}
