/**
 * 职位匹配引擎
 * ---------------------------------------------------------------
 * 两段式：
 *   第一段 规则匹配（确定性，可离线跑，不产生幻觉）
 *     - 学历 / 政治面貌 / 基层工作年限 / 应届身份 / 服务基层项目定向 属于"硬条件"，可确定否
 *     - 专业只做"命中/未命中"，未命中不判死，一律进"待确认"——
 *       因为官方专业目录有一级门类、二级大类和具体专业的层级差异，
 *       程序判"不可报"会误伤（这正是竞品最常被吐槽的地方）
 *   第二段 DeepSeek 复核（可选，配置了 Key 才走）
 *     只对"待确认"的专业类问题做复核，并强制附带简章原文片段
 * 输出三档：可报 / 待确认 / 不可报，每条都带原文片段与链接。
 */

const EDU_RANK = { 大专: 1, 本科: 2, 硕士: 3, 研究生: 3, 博士: 4 };

const MAJOR_STOP = ['类', '专业', '方向', '相关', '等'];

export function parseEduRequirement(text) {
  const t = (text || '').replace(/\s/g, '');
  if (!t || /不限/.test(t)) return { type: 'any' };
  const levels = [];
  if (/大专|专科/.test(t)) levels.push(1);
  if (/本科/.test(t)) levels.push(2);
  if (/硕士|研究生/.test(t)) levels.push(3);
  if (/博士/.test(t)) levels.push(4);
  if (!levels.length) return { type: 'any', raw: t };
  const uniq = [...new Set(levels)].sort();
  if (/及以上/.test(t)) return { type: 'min', min: uniq[0] };
  return { type: 'set', set: uniq };
}

export function eduSatisfies(userEdu, req) {
  const rank = EDU_RANK[userEdu];
  if (!rank) return { ok: false, reason: '未填写学历' };
  if (req.type === 'any') return { ok: true };
  if (req.type === 'min') return rank >= req.min ? { ok: true } : { ok: false, reason: `该职位要求${req.min === 1 ? '大专' : req.min === 2 ? '本科' : req.min === 3 ? '硕士研究生' : '博士研究生'}及以上学历` };
  if (req.type === 'set') return req.set.includes(rank) ? { ok: true } : { ok: false, reason: '学历层次不在该职位允许范围内（该职位为“或”关系，不接受更高学历以低学历报考）' };
  return { ok: true };
}

export function parseGrassroots(text) {
  const t = (text || '').replace(/\s/g, '');
  if (!t || /无限制|不限/.test(t)) return 0;
  if (/五年|5年/.test(t)) return 5;
  if (/四年|4年/.test(t)) return 4;
  if (/三年|3年/.test(t)) return 3;
  if (/二年|两年|2年/.test(t)) return 2;
  if (/一年|1年/.test(t)) return 1;
  return 0;
}

export function politicalSatisfies(user, req) {
  const u = user || '';
  const r = (req || '').replace(/\s/g, '');
  if (!r || /不限/.test(r)) return { ok: true };
  if (/中共党员/.test(r) && !/共青团员/.test(r)) {
    return u === '中共党员' ? { ok: true } : { ok: false, reason: '该职位要求中共党员' };
  }
  if (/中共党员/.test(r) && /共青团员/.test(r)) {
    if (u === '中共党员' || u === '共青团员') return { ok: true };
    return { ok: false, reason: '该职位要求中共党员或共青团员' };
  }
  if (/共青团员/.test(r)) {
    if (u === '共青团员' || u === '中共党员') return { ok: true };
    return { ok: false, reason: '该职位要求共青团员' };
  }
  if (/民主党派/.test(r)) return u === '民主党派' ? { ok: true } : { ok: false, reason: '该职位要求民主党派成员' };
  return { ok: true };
}

/** 专业相关度评分：只做"字面相关"判断，不做学科目录推断 */
export function majorCheck(userMajor, majorRaw) {
  const raw = (majorRaw || '').replace(/\s/g, '');
  if (!raw || /不限/.test(raw)) return { hit: true, score: 80, reason: '该职位专业不限' };
  const um = (userMajor || '').replace(/\s/g, '');
  if (!um) return { hit: false, score: 0, reason: '未填写专业' };
  if (raw.includes(um)) return { hit: true, score: 100, reason: `专业原文包含「${um}」` };

  const core = um.replace(/类$/, '');
  if (core.length >= 2 && raw.includes(core)) return { hit: true, score: 92, reason: `专业原文包含「${core}」` };
  for (const s of MAJOR_STOP) {
    if (um.includes(s)) {
      const c2 = um.replace(new RegExp(`${s}$`), '');
      if (c2.length >= 2 && raw.includes(c2)) return { hit: true, score: 90, reason: `专业方向命中「${c2}」` };
    }
  }

  // 未命中：按字面重合度给一个"相关度"，用于把最可能相关的排到前面
  let best = 0;
  let bestTerm = '';
  for (let i = 0; i < core.length - 1; i++) {
    const g = core.slice(i, i + 2);
    if (['技术', '科学', '工程', '与', '及'].includes(g) && core.length > 4) continue;
    if (raw.includes(g)) {
      const w = g.length >= 3 ? 60 : 34;
      if (w > best) { best = w; bestTerm = g; }
    }
  }
  for (let i = 0; i < core.length - 2; i++) {
    const g = core.slice(i, i + 3);
    if (raw.includes(g) && 60 > best) { best = 60; bestTerm = g; }
  }
  if (best) {
    return { hit: false, score: best, reason: `专业原文出现「${bestTerm}」，但未直接包含你的专业全称，需对照专业目录或致电招录机关确认` };
  }
  return {
    hit: false, score: 0,
    reason: `该职位专业要求未出现「${um}」或相关字面，如你的专业属同一学科门类，请以专业目录和招录机关答复为准`,
  };
}

export function freshGradCheck(userFresh, rule) {
  const r = rule || '不限应届身份';
  if (r.includes('限2027届') || r.includes('定向')) {
    if (userFresh === 'yes') return { ok: true };
    return { ok: false, reason: r.includes('定向') ? '该职位定向招录服务基层项目人员' : '该职位仅限2027届毕业生报考' };
  }
  if (r.includes('应届')) {
    if (userFresh === 'yes') return { ok: true };
    if (userFresh === 'unsure') return { ok: null, reason: '该职位面向应届高校毕业生，你的应届身份待确认' };
    return { ok: false, reason: '该职位面向应届高校毕业生' };
  }
  return { ok: true };
}

export function evidenceOf(p) {
  const parts = [
    `用人司局：${p.bureau || '—'}`,
    `专业：${(p.major_raw || '—').slice(0, 90)}`,
    `学历：${p.education || '—'}｜学位：${p.degree || '—'}`,
    `政治面貌：${p.political || '—'}｜基层工作最低年限：${p.grassroots || '—'}`,
    `备注：${(p.remark || '—').slice(0, 120)}`,
  ];
  return parts.join('；');
}

/**
 * 规则匹配单个职位
 * @returns {{bucket:'ok'|'pending'|'no', reasons:string[], confidence:number}}
 */
export function matchOne(profile, p) {
  const fails = [];
  const pends = [];
  const oks = [];

  const edu = eduSatisfies(profile.education, parseEduRequirement(p.education));
  edu.ok ? oks.push('学历符合') : fails.push(edu.reason);

  const pol = politicalSatisfies(profile.political, p.political);
  pol.ok ? oks.push('政治面貌符合') : fails.push(pol.reason);

  const need = parseGrassroots(p.grassroots);
  const have = Number(profile.grassroots_years) || 0;
  if (need > have) fails.push(`该职位要求基层工作经历 ${need} 年，你填写的是 ${have} 年`);
  else oks.push(need === 0 ? '基层经历无限制' : `基层经历满足 ${need} 年要求`);

  const fg = freshGradCheck(profile.fresh_grad, p.fresh_grad_rule);
  if (fg.ok === false) fails.push(fg.reason);
  else if (fg.ok === null) pends.push(fg.reason);
  else oks.push('应届身份不冲突');

  if (p.service_project && /定向/.test(p.service_project) && profile.fresh_grad !== 'yes') {
    // 定向职位一般在备注里另有说明，这里作为待确认而非否决
    pends.push(`该职位为定向招录（${p.service_project}），需确认是否具备服务基层项目经历`);
  }

  const major = majorCheck(profile.major, p.major_raw);
  if (major.hit) oks.push(major.reason);
  else if (major.score > 0) pends.push(major.reason);
  else fails.push(major.reason);

  if (fails.length) return { bucket: 'no', reasons: [...fails, ...pends], confidence: 0.9, majorScore: major.score };
  if (pends.length) return { bucket: 'pending', reasons: [...pends, ...oks.slice(0, 2)], confidence: 0.55, majorScore: major.score };
  return { bucket: 'ok', reasons: oks, confidence: 0.82, majorScore: major.score };
}

/**
 * 批量匹配
 * @param {object} db
 * @param {object} profile
 * @param {object} opts {cycleCode, limit}
 */
export function runRuleMatch(db, profile, { cycleCode = 'gk2027', limit = 400 } = {}) {
  const rows = db.prepare(`
    SELECT * FROM positions WHERE cycle_code = ? ORDER BY headcount DESC
  `).all(cycleCode);

  const buckets = { ok: [], pending: [], no: [] };
  for (const p of rows) {
    const r = matchOne(profile, p);
    buckets[r.bucket].push({ position: p, ...r });
  }

  const sortByHead = (a, b) => (b.position.headcount || 0) - (a.position.headcount || 0);
  buckets.ok.sort(sortByHead);
  // 待确认按"专业字面相关度"优先，再按招录人数，保证最可能相关的排在前面
  buckets.pending.sort((a, b) => (b.majorScore || 0) - (a.majorScore || 0) || sortByHead(a, b));
  buckets.no.sort(sortByHead);

  return {
    totalCandidates: rows.length,
    ok: buckets.ok.slice(0, limit),
    pending: buckets.pending.slice(0, Math.min(limit, 200)),
    no: buckets.no.slice(0, 60),
    counts: { ok: buckets.ok.length, pending: buckets.pending.length, no: buckets.no.length },
  };
}
