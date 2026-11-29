import { Router } from 'express';
import {
  parseEduRequirement, eduSatisfies, politicalSatisfies, parseGrassroots, freshGradCheck,
} from '../services/matcher.js';

const LIST_FIELDS = `
  id, dept_name, bureau, position_name, position_code, headcount, education, degree,
  major_raw, political, grassroots, fresh_grad_rule, work_location, interview_ratio,
  level, exam_category, position_attr, data_status, source_url, collected_at
`;

export default function positionsRoutes(db) {
  const r = Router();

  // ---------- 筛选选项 ----------
  r.get('/filters', (req, res) => {
    const cycle = req.query.cycle || 'gk2027';
    const distinct = (col) => db.prepare(
      `SELECT ${col} AS v, COUNT(*) n FROM positions WHERE cycle_code = ? AND ${col} IS NOT NULL GROUP BY ${col} ORDER BY n DESC`
    ).all(cycle).map((x) => ({ value: x.v, count: x.n }));
    res.json({
      cycle,
      education: distinct('education'),
      political: distinct('political'),
      grassroots: distinct('grassroots'),
      level: distinct('level'),
      exam_category: distinct('exam_category'),
      fresh_grad_rule: distinct('fresh_grad_rule'),
      total: db.prepare('SELECT COUNT(*) c FROM positions WHERE cycle_code = ?').get(cycle).c,
    });
  });

  // ---------- 职位列表（按"我的条件"语义筛选：返回"你能报的"） ----------
  r.get('/', (req, res) => {
    const {
      cycle = 'gk2027', major, education, political, fresh, grassroots,
      q, level, orgType, page = '1', pageSize = '20', sort = 'headcount',
    } = req.query;

    const where = ['cycle_code = @cycle'];
    const params = { cycle };
    if (q) {
      where.push(`(dept_name LIKE @q OR position_name LIKE @q OR major_raw LIKE @q OR remark LIKE @q OR work_location LIKE @q OR bureau LIKE @q)`);
      params.q = `%${q}%`;
    }
    if (level) { where.push('level = @level'); params.level = level; }
    if (orgType) { where.push('org_type = @orgType'); params.orgType = orgType; }

    const sql = `SELECT * FROM positions WHERE ${where.join(' AND ')}`;
    let rows = db.prepare(sql).all(params);

    const eduReq = education ? parseEduRequirement('') : null;
    const notes = [];

    if (education) {
      const before = rows.length;
      rows = rows.filter((p) => eduSatisfies(education, parseEduRequirement(p.education)).ok);
      notes.push(`已按学历「${education}」过滤掉 ${before - rows.length} 条不符合学历层次的职位`);
    }
    if (political) {
      const before = rows.length;
      rows = rows.filter((p) => politicalSatisfies(political, p.political).ok);
      notes.push(`已按政治面貌「${political}」过滤掉 ${before - rows.length} 条`);
    }
    if (grassroots !== undefined && grassroots !== '') {
      const have = Number(grassroots) || 0;
      const before = rows.length;
      rows = rows.filter((p) => parseGrassroots(p.grassroots) <= have);
      notes.push(`已按基层工作经历「${have} 年」过滤掉 ${before - rows.length} 条要求更高的职位`);
    }
    if (fresh) {
      const before = rows.length;
      rows = rows.filter((p) => freshGradCheck(fresh, p.fresh_grad_rule).ok !== false);
      notes.push(`已按应届身份过滤掉 ${before - rows.length} 条仅限 2027 届的职位`);
    }
    if (major) {
      const before = rows.length;
      const key = String(major).replace(/\s/g, '');
      rows = rows.filter((p) => (p.major_raw || '').includes(key) || /不限/.test(p.major_raw || ''));
      notes.push(`已按专业关键词「${major}」过滤，命中 ${rows.length} 条（专业口径以简章原文为准，未命中不等于不能报，建议再用 AI 匹配复核）`);
    }

    if (sort === 'headcount') rows.sort((a, b) => (b.headcount || 0) - (a.headcount || 0));
    else if (sort === 'dept') rows.sort((a, b) => a.dept_name.localeCompare(b.dept_name, 'zh'));

    const total = rows.length;
    const p = Math.max(1, Number(page) || 1);
    const size = Math.min(100, Math.max(1, Number(pageSize) || 20));
    const items = rows.slice((p - 1) * size, p * size).map((row) => ({
      id: row.id, deptName: row.dept_name, bureau: row.bureau, positionName: row.position_name,
      positionCode: row.position_code, headcount: row.headcount, education: row.education, degree: row.degree,
      majorRaw: row.major_raw, political: row.political, grassroots: row.grassroots,
      freshGradRule: row.fresh_grad_rule, workLocation: row.work_location, interviewRatio: row.interview_ratio,
      level: row.level, examCategory: row.exam_category, positionAttr: row.position_attr,
      dataStatus: row.data_status, sourceUrl: row.source_url, collectedAt: row.collected_at,
    }));

    res.json({
      items, total, page: p, pageSize: size, totalPages: Math.ceil(total / size),
      filters: { cycle, major, education, political, fresh, grassroots, q, level, orgType },
      notes,
      dataStatus: 'mirror',
      dataStatusNote: '本表数据来自国家公务员局《招考简章》原件（公开镜像文件）导入，字段未增删；点击任意职位可查看简章原文片段并跳转官方专题网站。',
    });
  });

  // ---------- 职位详情 ----------
  r.get('/:id', (req, res) => {
    const row = db.prepare('SELECT * FROM positions WHERE id = ?').get(req.params.id);
    if (!row) return res.status(404).json({ error: '职位不存在' });
    const doc = row.doc_id ? db.prepare('SELECT * FROM documents WHERE id = ?').get(row.doc_id) : null;
    const source = doc ? db.prepare('SELECT * FROM sources WHERE id = ?').get(doc.source_id) : null;
    const feedbacks = db.prepare(`
      SELECT id, kind, content, status, admin_note, created_at FROM feedbacks
      WHERE target_type = 'position' AND target_id = ? ORDER BY id DESC
    `).all(row.id);
    res.json({
      position: {
        id: row.id,
        deptCode: row.dept_code, deptName: row.dept_name, bureau: row.bureau, orgType: row.org_type,
        positionName: row.position_name, positionAttr: row.position_attr, positionDist: row.position_dist,
        summary: row.summary, positionCode: row.position_code, level: row.level, examCategory: row.exam_category,
        headcount: row.headcount, majorRaw: row.major_raw, education: row.education, degree: row.degree,
        political: row.political, grassroots: row.grassroots, serviceProject: row.service_project,
        profTest: row.prof_test, interviewRatio: row.interview_ratio, workLocation: row.work_location,
        settleLocation: row.settle_location, remark: row.remark, deptSite: row.dept_site, phone: row.phone,
        freshGradRule: row.fresh_grad_rule, dataStatus: row.data_status, sourceUrl: row.source_url,
        collectedAt: row.collected_at, cycleCode: row.cycle_code,
      },
      source: doc ? {
        title: doc.title, url: doc.url, publisher: doc.publisher, publishedAt: doc.published_at,
        fetchedAt: doc.fetched_at, coverage: doc.coverage, note: doc.note, org: source?.org, orgUrl: source?.base_url,
      } : null,
      feedbacks,
    });
  });

  return r;
}
