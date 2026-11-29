/**
 * 官方职位表导入器
 * ---------------------------------------------------------------
 * 支持两种输入：
 *   1) 国家公务员局《招考简章》原件（含4个工作表 .xls/.xlsx）
 *   2) 单表（如某省份分表）
 * 用法：
 *   node server/scripts/import-positions.js <文件路径> [--cycle=gk2027] [--status=mirror]
 * 说明：
 *   - 按表头名称取列，不依赖列顺序
 *   - fresh_grad_rule 为派生字段，原文保留在 remark
 *   - 数据状态由 --status 指定：official / mirror / unverified / sample
 *     mirror 表示"官方简章文件的公开镜像"，UI 上会显示"镜像"徽标而非"官方已核验"
 */
import fs from 'node:fs';
import path from 'node:path';
import XLSX from 'xlsx';

const HEADER_MAP = {
  部门代码: 'dept_code',
  部门名称: 'dept_name',
  用人司局: 'bureau',
  机构性质: 'org_type',
  招考职位: 'position_name',
  职位属性: 'position_attr',
  职位分布: 'position_dist',
  职位简介: 'summary',
  职位代码: 'position_code',
  机构层级: 'level',
  考试类别: 'exam_category',
  招考人数: 'headcount',
  专业: 'major_raw',
  学历: 'education',
  学位: 'degree',
  政治面貌: 'political',
  基层工作最低年限: 'grassroots',
  服务基层项目工作经历: 'service_project',
  是否在面试阶段组织专业能力测试: 'prof_test',
  面试人员比例: 'interview_ratio',
  工作地点: 'work_location',
  落户地点: 'settle_location',
  备注: 'remark',
  部门网站: 'dept_site',
  咨询电话1: 'phone',
};

const clean = (v) => {
  if (v === null || v === undefined) return null;
  const s = String(v).replace(/\s+/g, ' ').trim();
  return s === '' ? null : s;
};

/** 从备注里派生"应届生规则"，原文仍完整保留在 remark 字段 */
export function deriveFreshGradRule(remark, serviceProject) {
  const r = remark || '';
  if (/限\s*2027\s*届|仅限\s*2027\s*年应届|2027\s*届毕业生/.test(r)) return '限2027届毕业生';
  if (/限应届|应届高校毕业生|应届毕业生/.test(r)) return '应届（含择业期）可报';
  if (serviceProject && serviceProject.includes('定向')) return '定向服务基层项目人员';
  return '不限应届身份';
}

function parseSheet(rows, headerRowIdx) {
  const header = rows[headerRowIdx].map((h) => String(h || '').trim());
  const idx = {};
  header.forEach((h, i) => {
    if (HEADER_MAP[h]) idx[HEADER_MAP[h]] = i;
  });
  if (idx.position_code === undefined || idx.dept_name === undefined) return [];
  const out = [];
  for (let i = headerRowIdx + 1; i < rows.length; i++) {
    const row = rows[i];
    if (!row || !row[idx.position_code]) continue;
    const rec = {};
    for (const [field, col] of Object.entries(idx)) rec[field] = clean(row[col]);
    rec.headcount = Number.parseInt(rec.headcount, 10) || 1;
    // 唯一键的组成部分统一用空串代替 NULL（SQLite 中 NULL 互不相等，会导致去重失效）
    rec.dept_code = rec.dept_code || '';
    rec.bureau = rec.bureau || '';
    rec.position_code = String(rec.position_code);
    rec.fresh_grad_rule = deriveFreshGradRule(rec.remark, rec.service_project);
    out.push(rec);
  }
  return out;
}

export function readPositionFile(filePath) {
  const wb = XLSX.readFile(filePath);
  const all = [];
  for (const name of wb.SheetNames) {
    const rows = XLSX.utils.sheet_to_json(wb.Sheets[name], { header: 1, defval: '', blankrows: false });
    if (!rows.length) continue;
    // 找表头行：包含"职位代码"和"部门名称"的那一行
    const headerRowIdx = rows.findIndex(
      (r) => r.some((c) => String(c).trim() === '职位代码') && r.some((c) => String(c).trim() === '部门名称')
    );
    if (headerRowIdx === -1) continue;
    const parsed = parseSheet(rows, headerRowIdx);
    all.push(...parsed);
  }
  // 去重：以 (部门代码, 用人司局, 职位代码) 为唯一键
  const seen = new Set();
  return all.filter((p) => {
    const k = [p.dept_code || '', p.bureau || '', p.position_code].join('~');
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

export function importPositions(db, filePath, opts = {}) {
  const cycle = opts.cycle || 'gk2027';
  const status = opts.status || 'mirror';
  const docId = opts.docId || null;
  const sourceUrl = opts.sourceUrl || 'http://bm.scs.gov.cn/kl2027';
  const collectedAt = opts.collectedAt || new Date().toISOString().slice(0, 10);

  if (!fs.existsSync(filePath)) throw new Error(`找不到职位表文件：${filePath}`);
  const rows = readPositionFile(filePath);

  const stmt = db.prepare(`
    INSERT INTO positions (
      cycle_code, doc_id, dept_code, dept_name, bureau, org_type, position_name, position_attr,
      position_dist, summary, position_code, level, exam_category, headcount, major_raw, education,
      degree, political, grassroots, service_project, prof_test, interview_ratio, work_location,
      settle_location, remark, dept_site, phone, fresh_grad_rule, data_status, source_url, collected_at
    ) VALUES (
      @cycle_code, @doc_id, @dept_code, @dept_name, @bureau, @org_type, @position_name, @position_attr,
      @position_dist, @summary, @position_code, @level, @exam_category, @headcount, @major_raw, @education,
      @degree, @political, @grassroots, @service_project, @prof_test, @interview_ratio, @work_location,
      @settle_location, @remark, @dept_site, @phone, @fresh_grad_rule, @data_status, @source_url, @collected_at
    )
    ON CONFLICT(cycle_code, dept_code, bureau, position_code) DO UPDATE SET
      dept_name=excluded.dept_name, position_name=excluded.position_name, headcount=excluded.headcount,
      major_raw=excluded.major_raw, education=excluded.education, political=excluded.political,
      grassroots=excluded.grassroots, remark=excluded.remark, fresh_grad_rule=excluded.fresh_grad_rule,
      data_status=excluded.data_status, collected_at=excluded.collected_at
  `);

  const run = db.transaction((list) => {
    let n = 0;
    for (const p of list) {
      stmt.run({ cycle_code: cycle, doc_id: docId, data_status: status, source_url: sourceUrl, collected_at: collectedAt, ...p });
      n++;
    }
    return n;
  });

  const count = run(rows);
  return { count, cycle, status, file: path.basename(filePath) };
}

// ---------------- CLI ----------------
if (process.argv[1] && process.argv[1].replace(/\\/g, '/').endsWith('import-positions.js')) {
  const { getDb, initSchema } = await import('../src/db/index.js');
  const args = process.argv.slice(2);
  const file = args.find((a) => !a.startsWith('--'));
  if (!file) {
    console.error('用法: node server/scripts/import-positions.js <xls路径> [--cycle=gk2027] [--status=mirror]');
    process.exit(1);
  }
  const opt = Object.fromEntries(args.filter((a) => a.startsWith('--')).map((a) => a.replace(/^--/, '').split('=')));
  const db = initSchema(getDb());
  const res = importPositions(db, path.resolve(file), { cycle: opt.cycle, status: opt.status });
  console.log(`已导入 ${res.count} 条职位（批次 ${res.cycle}，状态 ${res.status}）`);
}
