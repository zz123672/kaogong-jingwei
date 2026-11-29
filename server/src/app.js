import 'dotenv/config';
import express from 'express';
import cookieParser from 'cookie-parser';
import crypto from 'node:crypto';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

import { getDb, initSchema } from './db/index.js';
import { isAiEnabled, MODEL } from './services/deepseek.js';

import metaRoutes from './routes/meta.js';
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

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '../..');

const db = initSchema(getDb());

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '256kb' }));
  app.use(cookieParser());

  // ---------- 匿名会话：cookie 里存随机 token，用户无需注册也能持久化个人状态 ----------
  const findUser = db.prepare('SELECT id, nickname FROM users WHERE token = ?');
  const createUser = db.prepare('INSERT INTO users (token) VALUES (?)');

  app.use('/api', (req, res, next) => {
    const COOKIE = 'gk_uid';
    let token = req.cookies?.[COOKIE];
    let row = token ? findUser.get(token) : null;
    if (!row) {
      token = crypto.randomUUID();
      const info = createUser.run(token);
      row = { id: Number(info.lastInsertRowid), nickname: null };
      res.cookie(COOKIE, token, {
        httpOnly: true,
        sameSite: 'lax',
        maxAge: 365 * 24 * 3600 * 1000,
        secure: process.env.NODE_ENV === 'production' && process.env.COOKIE_SECURE === '1',
      });
    }
    req.userId = row.id;
    req.userNickname = row.nickname;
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
