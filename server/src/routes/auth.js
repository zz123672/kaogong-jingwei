import crypto from 'node:crypto';
import { Router } from 'express';
import {
  hashPassword, verifyPassword, setSession, clearSession, newToken,
  normalizeEmail, validateEmail, validatePassword, publicUser,
} from '../services/auth.js';
import {
  sendPasswordResetMail, isMailEnabled, canPreviewResetLink,
} from '../services/mailer.js';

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

/**
 * 找回密码的申请限流：同一 IP 10 分钟最多 5 次，同一邮箱 60 秒最多 1 次。
 * 同样是纯内存，重启即清空。
 */
const RESET_IP_LIMIT = 5;
const RESET_IP_WINDOW_MS = 10 * 60 * 1000;
const RESET_EMAIL_GAP_MS = 60 * 1000;
const RESET_TTL_MINUTES = 30;
const resetHits = new Map(); // `ip:${ip}` / `mail:${email}` -> { count, at }

function tooManyResetRequests(ip, email) {
  const now = Date.now();
  const ipKey = `ip:${ip}`;
  const ipRec = resetHits.get(ipKey);
  if (ipRec && now - ipRec.at < RESET_IP_WINDOW_MS && ipRec.count >= RESET_IP_LIMIT) return true;

  const mailKey = `mail:${email}`;
  const mailRec = resetHits.get(mailKey);
  if (mailRec && now - mailRec.at < RESET_EMAIL_GAP_MS) return true;
  return false;
}

function noteResetRequest(ip, email) {
  const now = Date.now();
  for (const key of [`ip:${ip}`, `mail:${email}`]) {
    const rec = resetHits.get(key);
    if (!rec || now - rec.at > RESET_IP_WINDOW_MS) resetHits.set(key, { count: 1, at: now });
    else rec.count += 1;
  }
  if (resetHits.size > 1000) {
    for (const [k, v] of resetHits) if (now - v.at > RESET_IP_WINDOW_MS) resetHits.delete(k);
  }
}

/** 重置链接的站点地址：优先 PUBLIC_BASE_URL（反代后 host 可能不准），否则按请求头推断 */
function siteBase(req) {
  const configured = process.env.PUBLIC_BASE_URL?.trim();
  if (configured) return configured.replace(/\/+$/, '');
  const proto = String(req.headers['x-forwarded-proto'] || req.protocol || 'http').split(',')[0].trim();
  const host = String(req.headers['x-forwarded-host'] || req.get('host') || 'localhost:8787').split(',')[0].trim();
  return `${proto}://${host}`;
}

function sha256(s) {
  return crypto.createHash('sha256').update(s).digest('hex');
}

/** 邮箱脱敏：zhang***@example.com，重置页展示用，避免在链接页泄露完整邮箱 */
function maskEmail(email) {
  const [name, domain] = String(email || '').split('@');
  if (!domain) return '';
  const head = name.slice(0, Math.min(2, name.length));
  return `${head}${'*'.repeat(Math.min(3, Math.max(1, name.length - head.length)))}@${domain}`;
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
  const invalidateResets = db.prepare(
    "UPDATE password_resets SET used_at = datetime('now') WHERE user_id = ? AND used_at IS NULL"
  );
  const insertReset = db.prepare(`
    INSERT INTO password_resets (user_id, token_hash, expires_at, request_ip)
    VALUES (@user_id, @token_hash, datetime('now', @ttl), @request_ip)
  `);
  const findReset = db.prepare(`
    SELECT * FROM password_resets
    WHERE token_hash = ? AND used_at IS NULL AND expires_at > datetime('now')
  `);
  const useReset = db.prepare("UPDATE password_resets SET used_at = datetime('now') WHERE id = ?");
  const setPassword = db.prepare('UPDATE users SET password_hash = ? WHERE id = ?');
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

  /* ==================== 忘记密码 ==================== */

  /**
   * 申请重置链接。邮箱不存在时也返回同样的成功文案，
   * 否则这个接口就变成了「查这个邮箱有没有注册过」的探测器。
   */
  r.post('/auth/forgot', async (req, res) => {
    const email = normalizeEmail(req.body?.email);
    const emailErr = validateEmail(email);
    if (emailErr) return res.status(400).json({ error: emailErr });

    if (tooManyResetRequests(req.ip, email)) {
      return res.status(429).json({ error: '请求过于频繁，请稍后再试' });
    }
    noteResetRequest(req.ip, email);

    const payload = {
      ok: true,
      message: '如果这个邮箱已注册，重置链接已经发出，请查收（也看一眼垃圾邮件箱）',
      mailEnabled: isMailEnabled(),
      expiresInMinutes: RESET_TTL_MINUTES,
    };

    const row = byEmail.get(email);
    if (!row) {
      // 预览模式给一个必然失效的链接，点开提示「链接无效」，行为与未注册一致，不泄露账号是否存在
      if (canPreviewResetLink()) {
        payload.previewLink = `${siteBase(req)}/reset?token=${crypto.randomBytes(24).toString('base64url')}`;
      }
      return res.json(payload);
    }

    const raw = crypto.randomBytes(32).toString('base64url');
    invalidateResets.run(row.id); // 重新申请即作废上一条未使用的链接
    insertReset.run({
      user_id: row.id,
      token_hash: sha256(raw),
      ttl: `+${RESET_TTL_MINUTES} minutes`,
      request_ip: req.ip || null,
    });

    const link = `${siteBase(req)}/reset?token=${encodeURIComponent(raw)}`;
    const sent = await sendPasswordResetMail({
      to: row.email,
      link,
      nickname: row.nickname,
      minutes: RESET_TTL_MINUTES,
    });
    payload.mailSent = sent.sent;
    // 本地没有 SMTP 时，把链接直接回给页面，保证重置流程可完整演示
    if (canPreviewResetLink()) payload.previewLink = link;

    res.json(payload);
  });

  /** 校验链接是否还有效（页面加载时先查一次，避免用户填完密码才发现过期） */
  r.get('/auth/reset/check', (req, res) => {
    const token = String(req.query?.token || '');
    if (!token) return res.status(400).json({ valid: false, error: '缺少重置令牌' });
    const rec = findReset.get(sha256(token));
    if (!rec) return res.json({ valid: false });
    const owner = byId.get(rec.user_id);
    res.json({
      valid: true,
      email: maskEmail(owner?.email),
      expiresAt: rec.expires_at,
    });
  });

  /** 提交新密码：令牌一次一用，改完直接登录（换发新 token，其它设备的下线） */
  r.post('/auth/reset', (req, res) => {
    const token = String(req.body?.token || '');
    const password = req.body?.password;
    const pwErr = validatePassword(password);
    if (pwErr) return res.status(400).json({ error: pwErr });

    const rec = token ? findReset.get(sha256(token)) : null;
    if (!rec) return res.status(400).json({ error: '链接无效或已过期，请重新申请' });

    const owner = byId.get(rec.user_id);
    if (!owner?.email) return res.status(400).json({ error: '账号不存在或已注销，请重新注册' });

    const freshToken = newToken();
    db.transaction(() => {
      setPassword.run(hashPassword(password), owner.id);
      useReset.run(rec.id);
      rotateToken.run(freshToken, owner.id);
      touchLogin.run(owner.id);
    })();

    const guest = byId.get(req.userId);
    const orphaned = guest && !guest.email && guest.id !== owner.id
      ? hasGuestData.get({ id: guest.id }).n
      : 0;

    fails.delete(failKey(req, owner.email));
    setSession(res, freshToken);

    res.json({
      user: publicUser(byId.get(owner.id)),
      registered: true,
      orphanedGuestRecords: orphaned,
    });
  });

  return r;
}
