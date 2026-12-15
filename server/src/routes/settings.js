import { Router } from 'express';
import fs from 'node:fs';
import { isAiEnabled, resetClient, MODEL } from '../services/deepseek.js';

/**
 * 本机 AI 设置（仅桌面端可用，写入 userData/config.json）
 * ---------------------------------------------------------------
 * 桌面版安装包里不带任何 Key（带了自己的 Key 会被别人拿走）。
 * 使用者在自己电脑上填一次自己的 DeepSeek Key，保存后立刻生效，不用重启。
 * 这里不回传完整 Key，只回前 5 位和后 4 位，用来让用户确认填的是哪一把。
 */
function maskKey(k) {
  const t = String(k || '').trim();
  if (!t) return '';
  if (t.length <= 10) return t.slice(0, 2) + '…';
  return `${t.slice(0, 5)}…${t.slice(-4)}`;
}

function configPath() {
  return process.env.GK_CONFIG_PATH || '';
}

export default function settingsRoutes() {
  const r = Router();

  const readConfig = () => {
    const p = configPath();
    if (!p || !fs.existsSync(p)) return {};
    try {
      return JSON.parse(fs.readFileSync(p, 'utf8')) || {};
    } catch {
      return {};
    }
  };

  const state = () => ({
    enabled: isAiEnabled(),
    model: MODEL,
    masked: maskKey(process.env.DEEPSEEK_API_KEY || ''),
    configurable: Boolean(configPath()),
  });

  r.get('/settings/ai', (req, res) => {
    res.json(state());
  });

  r.post('/settings/ai', (req, res) => {
    const raw = String(req.body?.key || '').trim().replace(/^["']|["']$/g, '');
    if (!raw) return res.status(400).json({ error: '请填写 API Key' });
    if (!/^sk-[A-Za-z0-9_-]{16,}$/.test(raw)) {
      return res.status(400).json({ error: 'Key 格式不对：DeepSeek 的 Key 以 sk- 开头，后面是一串字母数字' });
    }
    const p = configPath();
    if (!p) {
      return res.status(400).json({ error: '当前不是桌面端运行，请在项目根目录的 .env 里配置 DEEPSEEK_API_KEY' });
    }
    try {
      const cfg = readConfig();
      cfg.deepseekApiKey = raw;
      if (!cfg.note) cfg.note = '桌面端 DeepSeek 配置，不进安装包';
      fs.mkdirSync(p.replace(/[\\/][^\\/]+$/, ''), { recursive: true });
      fs.writeFileSync(p, JSON.stringify(cfg, null, 2), 'utf8');
    } catch (e) {
      return res.status(500).json({ error: `保存失败：${e.message}` });
    }
    // 立即生效：isAiEnabled() 每次读 process.env；getClient() 缓存了旧 client，必须清掉
    process.env.DEEPSEEK_API_KEY = raw;
    resetClient();
    res.json(state());
  });

  r.delete('/settings/ai', (req, res) => {
    const p = configPath();
    if (!p) {
      return res.status(400).json({ error: '当前不是桌面端运行，请在项目根目录的 .env 里配置 DEEPSEEK_API_KEY' });
    }
    try {
      const cfg = readConfig();
      cfg.deepseekApiKey = '';
      fs.writeFileSync(p, JSON.stringify(cfg, null, 2), 'utf8');
    } catch (e) {
      return res.status(500).json({ error: `清除失败：${e.message}` });
    }
    delete process.env.DEEPSEEK_API_KEY;
    resetClient();
    res.json(state());
  });

  return r;
}
