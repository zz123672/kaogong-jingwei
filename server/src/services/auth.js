import crypto from 'node:crypto';

/**
 * 密码哈希：scrypt（Node 标准库，无额外依赖）。
 * 存储格式 scrypt$N$r$p$saltHex$hashHex —— 参数随哈希一起存，
 * 以后调高强度时老密码仍可验证。
 */
const PARAMS = { N: 16384, r: 8, p: 1, keylen: 64 };

export function hashPassword(password) {
  const salt = crypto.randomBytes(16);
  const hash = crypto.scryptSync(password, salt, PARAMS.keylen, {
    N: PARAMS.N,
    r: PARAMS.r,
    p: PARAMS.p,
    // 默认 maxmem 32MB 刚好卡在 16MB 之上，这里显式放宽避免 Node 版本差异
    maxmem: 64 * 1024 * 1024,
  });
  return `scrypt$${PARAMS.N}$${PARAMS.r}$${PARAMS.p}$${salt.toString('hex')}$${hash.toString('hex')}`;
}

export function verifyPassword(password, stored) {
  if (!stored || typeof stored !== 'string') return false;
  const parts = stored.split('$');
  if (parts.length !== 6 || parts[0] !== 'scrypt') return false;
  const N = Number(parts[1]);
  const r = Number(parts[2]);
  const p = Number(parts[3]);
  const salt = Buffer.from(parts[4], 'hex');
  const expect = Buffer.from(parts[5], 'hex');
  if (!N || !r || !p || !salt.length || !expect.length) return false;
  let actual;
  try {
    actual = crypto.scryptSync(password, salt, expect.length, {
      N, r, p, maxmem: 64 * 1024 * 1024,
    });
  } catch {
    return false;
  }
  // 长度一致时用定时安全比较，避免按字节逐位泄露
  return actual.length === expect.length && crypto.timingSafeEqual(actual, expect);
}

/** 会话 cookie：内容就是 users.token，换 token 即换身份 */
export const SESSION_COOKIE = 'gk_uid';
const MAX_AGE = 365 * 24 * 3600 * 1000;

export function cookieOptions() {
  return {
    httpOnly: true,
    sameSite: 'lax',
    maxAge: MAX_AGE,
    path: '/',
    secure: process.env.NODE_ENV === 'production' && process.env.COOKIE_SECURE === '1',
  };
}

export function setSession(res, token) {
  res.cookie(SESSION_COOKIE, token, cookieOptions());
}

export function clearSession(res) {
  res.clearCookie(SESSION_COOKIE, { ...cookieOptions(), maxAge: undefined });
}

export function newToken() {
  return crypto.randomUUID();
}

/** 邮箱规范化：统一小写去空格，避免 A@x.com 与 a@x.com 注册成两个账号 */
export function normalizeEmail(input) {
  return String(input || '').trim().toLowerCase();
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function validateEmail(email) {
  if (!email) return '请填写邮箱';
  if (email.length > 120) return '邮箱过长';
  if (!EMAIL_RE.test(email)) return '邮箱格式不正确';
  return null;
}

export function validatePassword(pw) {
  if (!pw) return '请设置密码';
  if (typeof pw !== 'string') return '密码格式不正确';
  if (pw.length < 8) return '密码至少 8 位';
  if (pw.length > 72) return '密码最多 72 位';
  return null;
}

/** 对外返回的用户对象：绝不包含 password_hash / token */
export function publicUser(row) {
  if (!row) return null;
  return {
    id: row.id,
    email: row.email || null,
    nickname: row.nickname || null,
    registered: Boolean(row.email),
    createdAt: row.created_at,
    lastLoginAt: row.last_login_at || null,
  };
}
