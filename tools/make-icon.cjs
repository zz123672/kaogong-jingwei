/**
 * 图标生成器（零新增依赖）
 * ---------------------------------------------------------------
 * 用 Electron 自己的 Chromium 把 SVG 光栅化到各尺寸，再手写 ICO 容器。
 * ICO 从 Vista 起支持「内嵌 PNG」，所以不需要任何 ico 编码库：
 *   6 字节头 + 每条 16 字节目录项 + 各尺寸 PNG 原始字节
 *
 * 用法：env -u ELECTRON_RUN_AS_NODE npx electron tools/make-icon.cjs
 * 产出：tools/icon-out/<变体>/{1024,512,256,128,64,48,32,24,16}.png
 *       tools/icon-out/<变体>/icon.ico
 *       tools/icon-out/compare.png   ← 三版并排 + 小尺寸放大对比
 */
const { app, BrowserWindow } = require('electron');
const fs = require('node:fs');
const path = require('node:path');

const BG_DEFS = `
  <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="#26486f"/>
    <stop offset="0.55" stop-color="#1e3a5f"/>
    <stop offset="1" stop-color="#13202f"/>
  </linearGradient>`;

const VARIANTS = {
  // A. 经纬球：白色实心球 + 镂空经纬线。小尺寸缩下去是干净的球体，不会糊成线团
  globe: `
<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">
  <defs>${BG_DEFS}
    <clipPath id="ball"><circle cx="512" cy="512" r="304"/></clipPath>
  </defs>
  <rect width="1024" height="1024" rx="224" fill="url(#bg)"/>
  <circle cx="512" cy="512" r="304" fill="#f7fafc"/>
  <g clip-path="url(#ball)">
    <g fill="none" stroke="#1e3a5f" stroke-width="34">
      <path d="M512 208 V816"/>
      <ellipse cx="512" cy="512" rx="150" ry="304"/>
      <path d="M208 372 Q512 442 816 372"/>
      <path d="M208 652 Q512 582 816 652"/>
    </g>
    <path d="M200 512 H824" stroke="#0f9d76" stroke-width="38"/>
  </g>
</svg>`,

  // B. 定位靶：白环 + 十字准星 + 绿点 —— 对应「锁定目标岗位」
  grid: `
<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">
  <defs>${BG_DEFS}</defs>
  <rect width="1024" height="1024" rx="224" fill="url(#bg)"/>
  <circle cx="512" cy="512" r="290" fill="none" stroke="#ffffff" stroke-opacity="0.9" stroke-width="44"/>
  <g stroke="#ffffff" stroke-opacity="0.55" stroke-width="30" stroke-linecap="round">
    <path d="M512 108 V286"/><path d="M512 738 V916"/>
    <path d="M108 512 H286"/><path d="M738 512 H916"/>
  </g>
  <circle cx="512" cy="512" r="96" fill="#34d399"/>
</svg>`,

  // C. 字标：黑体大字「经｜纬」—— 笔画实、缩到 32px 还是一块清楚的形
  wordmark: `
<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">
  <defs>${BG_DEFS}</defs>
  <rect width="1024" height="1024" rx="224" fill="url(#bg)"/>
  <text x="512" y="660" text-anchor="middle"
        font-family="Microsoft YaHei, SimHei, PingFang SC, sans-serif"
        font-size="440" font-weight="bold" fill="#ffffff" letter-spacing="-24">经纬</text>
  <rect x="272" y="742" width="480" height="22" rx="11" fill="#34d399"/>
</svg>`,
};

const BIG = [1024, 512];
const ICO_SIZES = [16, 24, 32, 48, 64, 128, 256];

function pageHtml(svg) {
  return `<!doctype html><meta charset="utf-8">
<style>html,body{margin:0;background:transparent}</style>
<script>
const SVG = ${JSON.stringify(svg)};
const img = new Image();
img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(SVG);
window.__ready = img.decode();
window.__render = (sizes) => {
  const out = {};
  for (const s of sizes) {
    const c = document.createElement('canvas');
    c.width = c.height = s;
    const ctx = c.getContext('2d');
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, s, s);
    out[s] = c.toDataURL('image/png');
  }
  return out;
};
</script>`;
}

function buildIco(entries) {
  const n = entries.length;
  const head = Buffer.alloc(6);
  head.writeUInt16LE(0, 0);
  head.writeUInt16LE(1, 2); // type = icon
  head.writeUInt16LE(n, 4);

  const dirs = [];
  let offset = 6 + 16 * n;
  for (const { size, buf } of entries) {
    const d = Buffer.alloc(16);
    d.writeUInt8(size >= 256 ? 0 : size, 0); // 0 表示 256
    d.writeUInt8(size >= 256 ? 0 : size, 1);
    d.writeUInt8(0, 2); // 调色板数
    d.writeUInt8(0, 3); // reserved
    d.writeUInt16LE(1, 4); // color planes
    d.writeUInt16LE(32, 6); // bits per pixel
    d.writeUInt32LE(buf.length, 8);
    d.writeUInt32LE(offset, 12);
    offset += buf.length;
    dirs.push(d);
  }
  return Buffer.concat([head, ...dirs, ...entries.map((e) => e.buf)]);
}

function compareHtml(names) {
  return `<!doctype html><meta charset="utf-8">
<style>html,body{margin:0;background:#f5f7fa}canvas{display:block}</style>
<script>
window.__ready = Promise.resolve(true);
window.__draw = async (imgs, labels) => {
  const W = 1320, H = 700, COL = W / imgs.length;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#f5f7fa'; ctx.fillRect(0, 0, W, H);
  for (let i = 0; i < imgs.length; i++) {
    const big = new Image(); big.src = imgs[i].big; await big.decode();
    const cx = COL * i + COL / 2;
    ctx.save();
    ctx.shadowColor = 'rgba(30,58,95,.18)'; ctx.shadowBlur = 22; ctx.shadowOffsetY = 8;
    ctx.drawImage(big, cx - 130, 60, 260, 260);
    ctx.restore();
    // 小尺寸实际效果：32px 用最近邻放大 3 倍，看轮廓是否还认得
    const sm = new Image(); sm.src = imgs[i].small; await sm.decode();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(sm, cx - 48, 370, 96, 96);
    ctx.fillStyle = '#16293f';
    ctx.font = '600 20px "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(labels[i], cx, 520);
    ctx.fillStyle = '#6b7280';
    ctx.font = '15px "Microsoft YaHei", sans-serif';
    ctx.fillText('32px 实际像素（放大 3 倍）', cx, 552);
  }
  return c.toDataURL('image/png');
};
</script>`;
}

async function shoot(win, svg, sizes) {
  await win.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(pageHtml(svg)));
  await win.webContents.executeJavaScript('window.__ready');
  const res = await win.webContents.executeJavaScript(`window.__render(${JSON.stringify(sizes)})`);
  const out = {};
  for (const s of sizes) out[s] = Buffer.from(res[s].split(',')[1], 'base64');
  return out;
}

async function main() {
  const outRoot = path.join(__dirname, 'icon-out');
  fs.rmSync(outRoot, { recursive: true, force: true });
  fs.mkdirSync(outRoot, { recursive: true });

  const win = new BrowserWindow({
    width: 400,
    height: 400,
    show: false,
    webPreferences: { sandbox: true, contextIsolation: true, offscreen: false },
  });

  const previews = [];
  const labels = { globe: 'A 经纬球', grid: 'B 网格定位', wordmark: 'C 字标经纬' };

  for (const [name, svg] of Object.entries(VARIANTS)) {
    const pngs = await shoot(win, svg, [...ICO_SIZES, ...BIG]);
    const dir = path.join(outRoot, name);
    fs.mkdirSync(dir, { recursive: true });
    for (const [size, buf] of Object.entries(pngs)) {
      fs.writeFileSync(path.join(dir, `${size}.png`), buf);
    }
    const ico = buildIco(ICO_SIZES.map((s) => ({ size: s, buf: pngs[s] })));
    fs.writeFileSync(path.join(dir, 'icon.ico'), ico);
    console.log(`[icon] ${name}: ico ${ico.length} B, 1024 png ${pngs[1024].length} B`);
    previews.push({ big: pngs[512].toString('base64'), small: pngs[32].toString('base64') });
  }

  // 并排对比图
  await win.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(compareHtml()));
  const imgs = previews.map((p) => ({
    big: 'data:image/png;base64,' + p.big,
    small: 'data:image/png;base64,' + p.small,
  }));
  const dataUrl = await win.webContents.executeJavaScript(
    `window.__draw(${JSON.stringify(imgs)}, ${JSON.stringify(Object.values(labels))})`
  );
  fs.writeFileSync(path.join(outRoot, 'compare.png'), Buffer.from(dataUrl.split(',')[1], 'base64'));
  console.log('[icon] compare.png 已生成');

  win.destroy();
  app.quit();
}

app.whenReady().then(main).catch((e) => {
  console.error('[icon] 失败', e);
  app.exit(1);
});
