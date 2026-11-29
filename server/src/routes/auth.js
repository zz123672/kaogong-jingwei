import { Router } from 'express';
import {
  hashPassword, verifyPassword, setSession, clearSession, newToken,
  normalizeEmail, validateEmail, validatePassword, publicUser,
} from '../services/auth.js';

/**
 * 登录失败限流：同一 IP + 邮箱连续失败 5 次，锁 10 分钟。
 * 纯内存计数，重启即清空——够用，且不引入额外依赖。
 */
const FAIL_LIMIT = 5;
const LOCK_MS = 10 * 60 * 1000;
const fails = new Map(); // key -> { count, until }

function failKey(req, email) {
  return `${req.ip}|${email}`;
}

function isLocked(key) {
  const rec = fails.get(key);
  if (!rec) return false;
  if (rec.until && rec.until > Date.now()) return true;
  if (rec.until && rec.until <= Date.now()) fails.delete(key);
  return false;
}

function markFail(key) {
  const rec = fails.get(key) || { count: 0, until: 0 };
  rec.count += 1;
  if (rec.count >= FAIL_LIMIT) {
    rec.until = Date.now() + LOCK_MS;
    rec.count = 0;
  }
  fails.set(key, rec);
  // 顺手清掉过期项，避免 Map 无限增长
  if (fails.size > 500) {
    const now = Date.now();
    for (const [k, v] of fails) if (!v.until || v.until < now) fails.delete(k);
  }
}

export default function authRoutes(db) {
  const r = Router();

  const byEmail = db.prepare('SELECT * FROM users WHERE email = ?');
  const byId = db.prepare('SELECT * FROM users WHERE id = ?');
  const upgrade = db.prepare(`
    UPDATE users SET email = @email, password_hash = @password_hash,
                     nickname = @nickname, last_login_at = datetime('now')
    WHERE id = @id
  `);
  const touchLogin = db.prepare("UPDATE users SET last_login_at = datetime('now') WHERE id = ?");
  const rotateToken = db.prepare('UPDATE users SET token = ? WHERE id = ?');
  const hasGuestData = db.prepare(`
    SELECT
      (SELECT COUNT(*) FROM favorites WHERE user_id = @id) +
      (SELECT COUNT(*) FROM todos     WHERE user_id = @id) +
      (SELECT COUNT(*) FROM posts     WHERE user_id = @id) +
      (SELECT COUNT(*) FROM qa_history WHERE user_id = @id) +
      (SELECT COUNT(*) FROM profiles  WHERE user_id = @id) AS n
  `);

  /** 当前身份：未注册时 registered=false，前端据此显示「登录」 */
  r.get('/auth/me', (req, res) => {
    const row = byId.get(req.userId);
    res.json({ user: publicUser(row), registered: Boolean(row?.email) });
  });

  /** 注册：把当前匿名用户升级为邮箱账号，收藏/待办/提问记录原样保留 */
  r.post('/auth/register', (req, res) => {
    const email = normalizeEmail(req.body?.email);
    const password = req.body?.password;
    const nicknameRaw = String(req.body?.nickname || '').trim();

    const emailErr = validateEmail(email);
    if (emailErr) return res.status(400).json({ error: emailErr });
    const pwErr = validatePassword(password);
    if (pwErr) return res.status(400).json({ error: pwErr });
    if (nicknameRaw.length > 20) return res.status(400).json({ error: '昵称最多 20 个字' });

    const me = byId.get(req.userId);
    if (me?.email) return res.status(400).json({ error: '当前已登录，如需注册新账号请先退出' });

    const exists = byEmail.get(email);
    if (exists) return res.status(409).json({ error: '该邮箱已注册，请直接登录' });

    // 昵称：没填就用邮箱 @ 前缀，博客里不至于全是「匿名同学」
    const nickname = nicknameRaw || email.split('@')[0].slice(0, 20);

    try {
      upgrade.run({
        id: req.userId,
        email,
        password_hash: hashPassword(password),
        nickname,
      });
    } catch (e) {
      // 并发注册同一邮箱时唯一索引会报错
      if (String(e.message).includes('UNIQUE')) {
        return res.status(409).json({ error: '该邮箱已注册，请直接登录' });
      }
      throw e;
    }

    res.status(201).json({ user: publicUser(byId.get(req.userId)), registered: true });
  });

  /** 登录：校验通过后换发新 token，旧 token 立即失效 */
  r.post('/auth/login', (req, res) => {
    const email = normalizeEmail(req.body?.email);
    const password = req.body?.password;

    const emailErr = validateEmail(email);
    if (emailErr) return res.status(400).json({ error: emailErr });
    if (!password) return res.status(400).json({ error: '请填写密码' });

    const key = failKey(req, email);
    if (isLocked(key)) {
      return res.status(429).json({ error: '尝试次数过多，请 10 分钟后再试' });
    }

    const row = byEmail.get(email);
    // 邮箱不存在与密码错误返回同一句话，避免被用来探测哪些邮箱注册过
    if (!row || !verifyPassword(password, row.password_hash)) {
      markFail(key);
      return res.status(401).json({ error: '邮箱或密码不正确' });
    }
    fails.delete(key);

    const token = newToken();
    rotateToken.run(token, row.id);
    touchLogin.run(row.id);
    setSession(res, token);

    // 之前以匿名身份留下的数据不会被合并，明确告知，避免用户以为丢了
    const guest = byId.get(req.userId);
    const orphaned = guest && !guest.email && guest.id !== row.id
      ? hasGuestData.get({ id: guest.id }).n
      : 0;

    res.json({
      user: publicUser(byId.get(row.id)),
      registered: true,
      orphanedGuestRecords: orphaned,
    });
  });

  /** 退出：清 cookie 并让当前 token 失效，下次访问自动落回匿名身份 */
  r.post('/auth/logout', (req, res) => {
    try {
      rotateToken.run(newToken(), req.userId);
    } catch {
      // token 冲突等极端情况忽略，清 cookie 才是关键
    }
    clearSession(res);
    res.json({ ok: true });
  });

  return r;
}
