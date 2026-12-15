import 'dotenv/config';
import express from 'express';
import cookieParser from 'cookie-parser';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

import { getDb, initSchema } from './db/index.js';
import { isAiEnabled, MODEL } from './services/deepseek.js';
import { SESSION_COOKIE, setSession, newToken } from './services/auth.js';

import metaRoutes from './routes/meta.js';
import authRoutes from './routes/auth.js';
import positionsRoutes from './routes/positions.js';
import cutoffsRoutes from './routes/cutoffs.js';
import timelineRoutes from './routes/timeline.js';
import chatRoutes from './routes/chat.js';
import profileRoutes from './routes/profile.js';
import matchRoutes from './routes/match.js';
import favoritesRoutes from './routes/favorites.js';
import todosRoutes from './routes/todos.js';
import blogRoutes from './routes/blog.js';
import feedbackRoutes from './routes/feedbacks.js';
import settingsRoutes from './routes/settings.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '../..');

const db = initSchema(getDb());

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '256kb' }));
  app.use(cookieParser());

  // ---------- 会话：cookie 里存随机 token。
  // 未注册用户也能用（匿名身份承载收藏/待办），注册后同一行升级为邮箱账号 ----------
  const findUser = db.prepare('SELECT id, nickname, email FROM users WHERE token = ?');
  const createUser = db.prepare('INSERT INTO users (token) VALUES (?)');

  app.use('/api', (req, res, next) => {
    const token = req.cookies?.[SESSION_COOKIE];
    let row = token ? findUser.get(token) : null;
    if (!row) {
      const fresh = newToken();
      const info = createUser.run(fresh);
      row = { id: Number(info.lastInsertRowid), nickname: null, email: null };
      setSession(res, fresh);
    }
    req.userId = row.id;
    req.userNickname = row.nickname;
    req.userEmail = row.email || null;
    next();
  });

  // ---------- 健康检查 / 能力探测 ----------
  app.get('/api/health', (req, res) => {
    res.json({
      ok: true,
      time: new Date().toISOString(),
      ai: { enabled: isAiEnabled(), model: MODEL, provider: 'deepseek', baseURL: 'https://api.deepseek.com' },
      db: { positions: db.prepare('SELECT COUNT(*) c FROM positions').get().c },
    });
  });

  app.use('/api', metaRoutes(db));
  app.use('/api', authRoutes(db));
  app.use('/api/positions', positionsRoutes(db));
  app.use('/api', cutoffsRoutes(db));
  app.use('/api', timelineRoutes(db));
  app.use('/api', chatRoutes(db));
  app.use('/api', profileRoutes(db));
  app.use('/api', matchRoutes(db));
  app.use('/api', favoritesRoutes(db));
  app.use('/api', todosRoutes(db));
  app.use('/api', blogRoutes(db));
  app.use('/api', feedbackRoutes(db));
  app.use('/api', settingsRoutes());

  // ---------- 静态前端 ----------
  const dist = path.join(ROOT, 'web/dist');
  if (fs.existsSync(dist)) {
    app.use(express.static(dist, { index: false, maxAge: '1h' }));
    // SPA 兜底（Express 5 不再支持 '*' 字符串通配）
    app.use((req, res, next) => {
      if (req.method !== 'GET' || req.path.startsWith('/api')) return next();
      res.sendFile(path.join(dist, 'index.html'));
    });
  }

  // ---------- 404 / 错误 ----------
  app.use('/api', (req, res) => res.status(404).json({ error: '接口不存在', path: req.path }));
  app.use((err, req, res, next) => {
    console.error('[error]', err);
    if (res.headersSent) return next(err);
    res.status(err.status || 500).json({ error: err.message || '服务器内部错误' });
  });

  return app;
}

export { db, isAiEnabled, MODEL, ROOT };
export default createApp;
