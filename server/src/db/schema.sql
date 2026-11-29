-- ============================================================
-- 考公信息助手 · 数据库表结构 (SQLite)
-- 设计原则：
--   1) 任何一条面向用户的"官方信息"都必须能追溯到 documents 表的一条原文记录（含 url + 采集日期）
--   2) 任何一条数据都带 data_status，未核验的数据不允许被标注为"官方"
--   3) 状态机字段用 CHECK 约束枚举，非法状态写不进数据库
-- ============================================================

PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;

-- ---------- 1. 数据源 ----------
CREATE TABLE IF NOT EXISTS sources (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  code          TEXT NOT NULL UNIQUE,
  name          TEXT NOT NULL,
  org           TEXT NOT NULL,
  base_url      TEXT NOT NULL,
  exam_type     TEXT NOT NULL CHECK (exam_type IN ('national','province')),
  region        TEXT,
  coverage_note TEXT,
  collected_at  TEXT NOT NULL,
  created_at    TEXT NOT NULL DEFAULT (datetime('now'))
);

-- ---------- 2. 官方原文（所有数据的出处） ----------
CREATE TABLE IF NOT EXISTS documents (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  source_id     INTEGER NOT NULL REFERENCES sources(id),
  cycle_code    TEXT,
  doc_type      TEXT NOT NULL CHECK (doc_type IN ('announcement','guide','cutoff','timeline','positions','notice')),
  title         TEXT NOT NULL,
  url           TEXT NOT NULL,
  publisher     TEXT,
  published_at  TEXT,
  fetched_at    TEXT NOT NULL,
  content       TEXT,
  coverage      TEXT NOT NULL DEFAULT '全文' CHECK (coverage IN ('全文','节选','镜像文件')),
  note          TEXT,
  created_at    TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_documents_cycle ON documents(cycle_code);

-- ---------- 3. 考试批次 ----------
CREATE TABLE IF NOT EXISTS exam_cycles (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  code          TEXT NOT NULL UNIQUE,
  label         TEXT NOT NULL,
  exam_type     TEXT NOT NULL CHECK (exam_type IN ('national','province')),
  region        TEXT,
  year          INTEGER NOT NULL,
  status        TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('upcoming','open','closed','archived')),
  source_id     INTEGER REFERENCES sources(id),
  coverage_note TEXT
);

-- ---------- 4. 职位表 ----------
CREATE TABLE IF NOT EXISTS positions (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  cycle_code      TEXT NOT NULL,
  doc_id          INTEGER REFERENCES documents(id),
  dept_code       TEXT,
  dept_name       TEXT NOT NULL,
  bureau          TEXT,               -- 用人司局
  org_type        TEXT,               -- 机构性质
  position_name   TEXT NOT NULL,
  position_attr   TEXT,               -- 职位属性（普通职位/特殊专业职位/公安机关人民警察职位…）
  position_dist   TEXT,               -- 职位分布
  summary         TEXT,               -- 职位简介
  position_code   TEXT NOT NULL,
  level           TEXT,               -- 机构层级
  exam_category   TEXT,               -- 考试类别
  headcount       INTEGER NOT NULL DEFAULT 1,
  major_raw       TEXT,               -- 专业（原文）
  education       TEXT,               -- 学历
  degree          TEXT,               -- 学位
  political       TEXT,               -- 政治面貌
  grassroots      TEXT,               -- 基层工作最低年限
  service_project TEXT,               -- 服务基层项目工作经历
  prof_test       TEXT,               -- 是否在面试阶段组织专业能力测试
  interview_ratio TEXT,               -- 面试人员比例
  work_location   TEXT,
  settle_location TEXT,
  remark          TEXT,               -- 备注（隐形限制大多在这里）
  dept_site       TEXT,
  phone           TEXT,
  fresh_grad_rule TEXT,               -- 由备注派生的应届生规则（派生字段，原文见 remark）
  data_status     TEXT NOT NULL DEFAULT 'unverified'
                  CHECK (data_status IN ('verified','mirror','unverified','sample')),
  source_url      TEXT,
  collected_at    TEXT,
  -- 唯一键：(批次, 部门代码, 用人司局, 职位代码)。
  -- 实测官方简章中同一「职位代码」会覆盖多个用人司局（如通信管理局系统），故不能只用职位代码做唯一键。
  UNIQUE (cycle_code, dept_code, bureau, position_code)
);
CREATE INDEX IF NOT EXISTS idx_positions_cycle ON positions(cycle_code);
CREATE INDEX IF NOT EXISTS idx_positions_edu ON positions(education);
CREATE INDEX IF NOT EXISTS idx_positions_political ON positions(political);
CREATE INDEX IF NOT EXISTS idx_positions_dept ON positions(dept_name);

-- ---------- 5. 国考合格线 ----------
CREATE TABLE IF NOT EXISTS cutoff_scores (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  cycle_code    TEXT NOT NULL,
  category      TEXT NOT NULL,        -- 职位类别（原文表述）
  total_score   INTEGER,              -- 总分合格线
  xingce_score  INTEGER,              -- 行测合格线
  specialty_score INTEGER,            -- 专业科目合格线
  note          TEXT,
  doc_id        INTEGER REFERENCES documents(id),
  source_url    TEXT NOT NULL,
  published_at  TEXT,
  collected_at  TEXT NOT NULL,
  UNIQUE (cycle_code, category)
);

-- ---------- 6. 省考进面分（可空，未收录时页面显示"暂未覆盖"） ----------
CREATE TABLE IF NOT EXISTS province_scores (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  cycle_code    TEXT NOT NULL,
  dept_name     TEXT,
  position_name TEXT,
  min_score     REAL,
  year          INTEGER,
  note          TEXT,
  source_url    TEXT,
  data_status   TEXT NOT NULL DEFAULT 'unverified'
                CHECK (data_status IN ('verified','mirror','unverified','sample')),
  collected_at  TEXT
);
CREATE INDEX IF NOT EXISTS idx_province_scores_cycle ON province_scores(cycle_code);

-- ---------- 7. 时间节点 ----------
CREATE TABLE IF NOT EXISTS timeline_events (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  cycle_code    TEXT NOT NULL,
  stage         TEXT NOT NULL,        -- 注册/报名/资格审查/缴费/准考证/笔试/成绩/面试…
  title         TEXT NOT NULL,
  start_at      TEXT,
  end_at        TEXT,
  note          TEXT,
  source_url    TEXT NOT NULL,
  is_confirmed  INTEGER NOT NULL DEFAULT 1,   -- 0 = 官方尚未公布，仅占位
  sort_order    INTEGER NOT NULL DEFAULT 100
);
CREATE INDEX IF NOT EXISTS idx_timeline_cycle ON timeline_events(cycle_code);

-- ---------- 8. 政策原文分块（供 AI 检索，只放官方原文） ----------
CREATE TABLE IF NOT EXISTS policy_chunks (
  id        INTEGER PRIMARY KEY AUTOINCREMENT,
  doc_id    INTEGER NOT NULL REFERENCES documents(id),
  seq       INTEGER,
  heading   TEXT,
  content   TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_chunks_doc ON policy_chunks(doc_id);

-- ---------- 9. 用户（匿名 token，无需注册即可持久化） ----------
-- 匿名用户先建行（token 认人），注册后升级为邮箱账号：补 email / password_hash。
-- email 允许为空（匿名用户），唯一性由部分唯一索引保证。
-- 注意：该索引不能写在这里 —— 老库的 users 表还没有 email 列，
-- 会在补列之前执行而报错，统一在 db/index.js 的 migrateUsersAccount 里创建。
CREATE TABLE IF NOT EXISTS users (
  id               INTEGER PRIMARY KEY AUTOINCREMENT,
  token            TEXT NOT NULL UNIQUE,
  nickname         TEXT,
  email            TEXT,
  password_hash    TEXT,
  email_verified   INTEGER NOT NULL DEFAULT 0,
  last_login_at    TEXT,
  created_at       TEXT NOT NULL DEFAULT (datetime('now'))
);

-- ---------- 9.1 密码重置令牌 ----------
-- 只存 token 的 sha256，不存明文：数据库泄露也无法直接用来改密码。
-- 一次一用（used_at 非空即失效），有效期 30 分钟；同一用户重新申请时旧令牌作废。
CREATE TABLE IF NOT EXISTS password_resets (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash  TEXT NOT NULL UNIQUE,
  expires_at  TEXT NOT NULL,
  used_at     TEXT,
  request_ip  TEXT,
  created_at  TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_password_resets_user ON password_resets(user_id);

-- ---------- 10. 我的条件 ----------
CREATE TABLE IF NOT EXISTS profiles (
  user_id         INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  education       TEXT,
  degree          TEXT,
  major           TEXT,
  political       TEXT,
  fresh_grad      TEXT CHECK (fresh_grad IN ('yes','no','unsure')),
  graduation_year INTEGER,
  grassroots_years INTEGER DEFAULT 0,
  grassroots_type TEXT,
  target_region   TEXT,
  updated_at      TEXT NOT NULL DEFAULT (datetime('now'))
);

-- ---------- 11. AI 职位匹配 ----------
CREATE TABLE IF NOT EXISTS match_runs (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id         INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  cycle_code      TEXT NOT NULL,
  engine          TEXT NOT NULL,      -- rule / rule+deepseek
  model           TEXT,
  candidate_count INTEGER DEFAULT 0,
  ok_count        INTEGER DEFAULT 0,
  pending_count   INTEGER DEFAULT 0,
  no_count        INTEGER DEFAULT 0,
  summary         TEXT,
  profile_snapshot TEXT,
  created_at      TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_match_runs_user ON match_runs(user_id);

CREATE TABLE IF NOT EXISTS match_results (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  run_id      INTEGER NOT NULL REFERENCES match_runs(id) ON DELETE CASCADE,
  position_id INTEGER NOT NULL REFERENCES positions(id),
  bucket      TEXT NOT NULL CHECK (bucket IN ('ok','pending','no')),
  reason      TEXT,
  evidence    TEXT,                   -- 职位表原文片段
  source_url  TEXT,
  confidence  REAL
);
CREATE INDEX IF NOT EXISTS idx_match_results_run ON match_results(run_id);

-- ---------- 12. 收藏 + 报名状态机 ----------
CREATE TABLE IF NOT EXISTS favorites (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  position_id INTEGER NOT NULL REFERENCES positions(id),
  status      TEXT NOT NULL DEFAULT '待报名'
              CHECK (status IN ('待报名','已报名','已缴费','已截止','已笔试','已出分','已进面','已录用')),
  note        TEXT,
  history     TEXT NOT NULL DEFAULT '[]',
  created_at  TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at  TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (user_id, position_id)
);

-- ---------- 13. 待办 ----------
CREATE TABLE IF NOT EXISTS todos (
  id                INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id           INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  cycle_code        TEXT,
  timeline_event_id INTEGER,
  title             TEXT NOT NULL,
  due_at            TEXT,
  done              INTEGER NOT NULL DEFAULT 0,
  done_at           TEXT,
  created_at        TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (user_id, timeline_event_id, title)
);

-- ---------- 14. 博客（UGC，非官方） ----------
CREATE TABLE IF NOT EXISTS topics (
  id       INTEGER PRIMARY KEY AUTOINCREMENT,
  zone     TEXT NOT NULL CHECK (zone IN ('national','province')),
  name     TEXT NOT NULL,
  UNIQUE (zone, name)
);

CREATE TABLE IF NOT EXISTS posts (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id      INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  zone         TEXT NOT NULL CHECK (zone IN ('national','province')),
  topic_id     INTEGER REFERENCES topics(id),
  title        TEXT NOT NULL,
  body         TEXT NOT NULL,
  -- 先审后发：草稿 → 待审核 → 已发布；管理员可置为已屏蔽
  status          TEXT NOT NULL DEFAULT 'pending'
                  CHECK (status IN ('draft','pending','published','blocked')),
  summary         TEXT,
  summary_meta    TEXT,
  moderation_note TEXT,
  created_at      TEXT NOT NULL DEFAULT (datetime('now')),
  published_at    TEXT,
  moderated_at    TEXT
);
CREATE INDEX IF NOT EXISTS idx_posts_zone ON posts(zone, status);

CREATE TABLE IF NOT EXISTS comments (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  post_id    INTEGER NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  body       TEXT NOT NULL,
  status     TEXT NOT NULL DEFAULT 'published' CHECK (status IN ('published','hidden')),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- ---------- 15. 反馈闭环 ----------
CREATE TABLE IF NOT EXISTS feedbacks (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id      INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  target_type  TEXT NOT NULL
               CHECK (target_type IN ('position','cutoff','province_score','timeline','policy','other')),
  target_id    INTEGER,
  target_label TEXT,
  kind         TEXT NOT NULL CHECK (kind IN ('信息有误','信息过期','缺少原文链接','分类/筛选不对','其他')),
  content      TEXT NOT NULL,
  status       TEXT NOT NULL DEFAULT '待处理'
               CHECK (status IN ('待处理','已采纳','已修复')),
  admin_note   TEXT,
  created_at   TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at   TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_feedbacks_target ON feedbacks(target_type, target_id);

-- ---------- 16. 迭代记录 ----------
CREATE TABLE IF NOT EXISTS changelog_entries (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  version     TEXT NOT NULL,
  title       TEXT NOT NULL,
  basis       TEXT NOT NULL,     -- 依据
  changes     TEXT NOT NULL,     -- 改了什么
  effect      TEXT NOT NULL,     -- 效果如何
  commit_ref  TEXT,
  released_at TEXT,
  sort_order  INTEGER NOT NULL DEFAULT 100
);

-- ---------- 17. 政策提问历史（个人状态，持久化） ----------
CREATE TABLE IF NOT EXISTS qa_history (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id      INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  question     TEXT NOT NULL,
  answer       TEXT,
  engine       TEXT,
  sources_json TEXT,
  disclaimer   TEXT,
  helpful      INTEGER,                      -- 1 有用 / 0 没用 / NULL 未评价
  created_at   TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_qa_user ON qa_history(user_id, id DESC);

-- ---------- 18. AI 调用审计 ----------
CREATE TABLE IF NOT EXISTS ai_logs (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id       INTEGER,
  route         TEXT NOT NULL,
  engine        TEXT NOT NULL,       -- deepseek / retrieval-fallback
  model         TEXT,
  input_digest  TEXT,
  output_digest TEXT,
  sources_json  TEXT,
  disclaimer    TEXT,
  latency_ms    INTEGER,
  created_at    TEXT NOT NULL DEFAULT (datetime('now'))
);
