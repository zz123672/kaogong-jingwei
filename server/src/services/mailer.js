import nodemailer from 'nodemailer';

/**
 * 发信能力按需启用：只有配置了 SMTP_HOST 才真的走 SMTP，
 * 否则「忘记密码」降级为开发预览模式（把链接直接回给页面），
 * 这样本地没有邮箱服务也能完整跑通重置流程，演示时不会卡住。
 */
export function mailConfig() {
  const host = process.env.SMTP_HOST?.trim();
  if (!host) return null;
  const port = Number(process.env.SMTP_PORT || 465);
  return {
    host,
    port,
    secure: process.env.SMTP_SECURE ? process.env.SMTP_SECURE === '1' : port === 465,
    user: process.env.SMTP_USER?.trim() || '',
    pass: process.env.SMTP_PASS || '',
    from: process.env.MAIL_FROM?.trim() || process.env.SMTP_USER?.trim() || 'no-reply@localhost',
  };
}

export function isMailEnabled() {
  return Boolean(mailConfig());
}

/**
 * 生产环境默认不把重置链接回传浏览器（否则任何人填别人邮箱就能拿到链接）。
 * 本地开发 / 显式 MAIL_PREVIEW=1 时才允许，方便无邮箱环境演示完整流程。
 */
export function canPreviewResetLink() {
  return process.env.NODE_ENV !== 'production' || process.env.MAIL_PREVIEW === '1';
}

let transporter = null;

function getTransport(cfg) {
  if (transporter) return transporter;
  transporter = nodemailer.createTransport({
    host: cfg.host,
    port: cfg.port,
    secure: cfg.secure,
    auth: cfg.user ? { user: cfg.user, pass: cfg.pass } : undefined,
    // 自建/校园邮箱常见自签证书，默认不拦，需要严格校验时设 SMTP_STRICT_TLS=1
    tls: { rejectUnauthorized: process.env.SMTP_STRICT_TLS === '1' },
  });
  return transporter;
}

function textBody({ nickname, link, minutes }) {
  return [
    `${nickname || '同学'}，你好：`,
    '',
    '我们收到了重置「公考经纬」账号密码的请求。点击下面的链接设置新密码：',
    '',
    link,
    '',
    `链接 ${minutes} 分钟内有效，且只能使用一次。`,
    '如果这不是你本人的操作，忽略这封邮件即可，密码不会发生变化。',
    '',
    '—— 公考经纬（考公信息助手）',
  ].join('\n');
}

function htmlBody({ nickname, link, minutes }) {
  return `<!doctype html><html><body style="margin:0;padding:24px;background:#f6f7f9;font-family:-apple-system,'Segoe UI','PingFang SC','Microsoft YaHei',sans-serif;color:#1c2b45">
  <div style="max-width:520px;margin:0 auto;background:#fff;border:1px solid #e5e8ee;border-radius:10px;padding:28px 26px">
    <div style="font-size:13px;letter-spacing:.08em;color:#8b95a6">公考经纬 · 账号安全</div>
    <h1 style="margin:10px 0 6px;font-size:19px;font-weight:600">重置密码</h1>
    <p style="margin:0 0 16px;font-size:13.5px;line-height:1.75;color:#42506b">
      ${nickname ? `${nickname}，你好：` : '你好：'}<br>
      我们收到了重置该账号密码的请求，点击下面的按钮设置新密码。
    </p>
    <a href="${link}" style="display:inline-block;background:#1c2b45;color:#fff;text-decoration:none;font-size:14px;padding:10px 22px;border-radius:6px">设置新密码</a>
    <p style="margin:18px 0 0;font-size:12px;line-height:1.8;color:#8b95a6">
      按钮无法点击时，把下面的链接复制到浏览器打开：<br>
      <span style="color:#42506b;word-break:break-all">${link}</span>
    </p>
    <hr style="border:none;border-top:1px solid #eef1f5;margin:20px 0">
    <p style="margin:0;font-size:12px;line-height:1.8;color:#8b95a6">
      链接 ${minutes} 分钟内有效，只能使用一次。若并非你本人操作，忽略本邮件即可，密码不会变化。
    </p>
  </div>
</body></html>`;
}

/**
 * 发重置邮件。返回 { sent, reason }，不抛异常 ——
 * 发信失败不应该让「已提交申请」的页面变成报错页。
 */
export async function sendPasswordResetMail({ to, link, nickname, minutes = 30 }) {
  const cfg = mailConfig();
  if (!cfg) return { sent: false, reason: 'smtp-not-configured' };

  try {
    await getTransport(cfg).sendMail({
      from: cfg.from,
      to,
      subject: '【公考经纬】重置密码',
      text: textBody({ nickname, link, minutes }),
      html: htmlBody({ nickname, link, minutes }),
    });
    return { sent: true };
  } catch (e) {
    console.error('[mail] 重置邮件发送失败:', e.message);
    return { sent: false, reason: 'send-failed' };
  }
}
