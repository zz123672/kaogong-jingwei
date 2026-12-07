/**
 * 用首页机器人的原始图片生成应用图标（零新增依赖）
 * ---------------------------------------------------------------
 * 输入：一张机器人立绘 PNG（浅灰白背景）
 * 处理：1) 从四边泛洪去掉浅色背景（只去连通区域，不碰机身白壳）
 *       2) 取剩余像素的包围盒 → 得到「头部」范围
 *       3) 按方案合成到 1024 方形画布
 *       4) 输出 16..1024 PNG + 手写 ICO 容器
 *
 * 用法：env -u ELECTRON_RUN_AS_NODE npx electron tools/make-icon-mascot.cjs <源图.png>
 */
const { app, BrowserWindow } = require('electron');
const fs = require('node:fs');
const path = require('node:path');

const SRC = process.argv[2];
const ICO_SIZES = [16, 24, 32, 48, 64, 128, 256];
const BIG = [1024, 512];

function buildIco(entries) {
  const n = entries.length;
  const head = Buffer.alloc(6);
  head.writeUInt16LE(0, 0);
  head.writeUInt16LE(1, 2);
  head.writeUInt16LE(n, 4);
  const dirs = [];
  let offset = 6 + 16 * n;
  for (const { size, buf } of entries) {
    const d = Buffer.alloc(16);
    d.writeUInt8(size >= 256 ? 0 : size, 0);
    d.writeUInt8(size >= 256 ? 0 : size, 1);
    d.writeUInt8(0, 2);
    d.writeUInt8(0, 3);
    d.writeUInt16LE(1, 4);
    d.writeUInt16LE(32, 6);
    d.writeUInt32LE(buf.length, 8);
    d.writeUInt32LE(offset, 12);
    offset += buf.length;
    dirs.push(d);
  }
  return Buffer.concat([head, ...dirs, ...entries.map((e) => e.buf)]);
}

function pageHtml(srcDataUrl) {
  return `<!doctype html><meta charset="utf-8">
<style>html,body{margin:0;background:#f5f7fa}canvas{display:block}</style>
<script>
const SRC = ${JSON.stringify(srcDataUrl)};
const SIZES = ${JSON.stringify([...ICO_SIZES, ...BIG])};

// 从四边泛洪，把背景变透明；只删与边缘连通、且颜色接近该边种子色的像素
function cutBackground(d, w, h, tol) {
  const seen = new Uint8Array(w * h);
  const bg = new Uint8Array(w * h);
  const seeds = [[0, 0], [w - 1, 0], [0, h - 1], [w - 1, h - 1]];
  const stack = [];
  for (const [x, y] of seeds) {
    const i = (y * w + x) * 4;
    stack.push([x, y, d[i], d[i + 1], d[i + 2]]);
  }
  while (stack.length) {
    const [x, y, sr, sg, sb] = stack.pop();
    const idx = y * w + x;
    if (seen[idx]) continue;
    seen[idx] = 1;
    const i = idx * 4;
    const a = d[i + 3];
    if (a === 0) { bg[idx] = 1; continue; }
    const dr = d[i] - sr, dg = d[i + 1] - sg, db = d[i + 2] - sb;
    if (Math.sqrt(dr * dr + dg * dg + db * db) > tol) continue;
    bg[idx] = 1;
    if (x > 0) stack.push([x - 1, y, sr, sg, sb]);
    if (x < w - 1) stack.push([x + 1, y, sr, sg, sb]);
    if (y > 0) stack.push([x, y - 1, sr, sg, sb]);
    if (y < h - 1) stack.push([x, y + 1, sr, sg, sb]);
  }
  return bg;
}

// 去白边：紧贴背景的那一圈像素，颜色换成「内侧邻居的平均色」。
// 不做这一步，放大 4 倍后边缘会挂一圈浅色描边（原图抗锯齿像素 + 背景色残留）。
function killHalo(d, bg, w, h) {
  const src = new Uint8ClampedArray(d);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = y * w + x, i = idx * 4;
      if (bg[idx]) { d[i + 3] = 0; continue; }
      let touch = false, r = 0, g = 0, b = 0, n = 0;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx, ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
          const j = ny * w + nx;
          if (bg[j]) touch = true;
          else { r += src[j * 4]; g += src[j * 4 + 1]; b += src[j * 4 + 2]; n++; }
        }
      }
      if (touch && n > 0) {
        d[i] = r / n;
        d[i + 1] = g / n;
        d[i + 2] = b / n;
        d[i + 3] = 255;
      }
    }
  }
}

window.__ready = (async () => {
  const img = new Image();
  img.src = SRC;
  await img.decode();
  const W = img.naturalWidth, H = img.naturalHeight;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, 0, 0);
  const imgData = ctx.getImageData(0, 0, W, H);
  const d = imgData.data;

  // 1) 去背景（tol 45 覆盖浅灰→白的渐变），再去掉紧贴背景的一圈白边
  const bg = cutBackground(d, W, H, 45);
  let cut = 0;
  for (let i = 0; i < bg.length; i++) if (bg[i]) cut++;
  killHalo(d, bg, W, H);
  ctx.putImageData(imgData, 0, 0);

  // 2) 包围盒：取「上半部分」的非背景像素，只要头部（含帽子 + 耳朵）
  let minX = W, maxX = 0, minY = H, maxY = 0;
  const headLimit = Math.round(H * 0.56);   // 原图头部大约在上 56%
  for (let y = 0; y < headLimit; y++) {
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4;
      if (d[i + 3] > 40) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  const bw = maxX - minX + 1, bh = maxY - minY + 1;

  // 3) 抠好的整图（透明底），供合成用
  const cutCanvas = document.createElement('canvas');
  cutCanvas.width = W; cutCanvas.height = H;
  cutCanvas.getContext('2d').drawImage(c, 0, 0);

  window.__info = { W, H, cutPixels: cut, bbox: { minX, minY, maxX, maxY, bw, bh } };
  window.__cutCanvas = cutCanvas;
  window.__headLimit = headLimit;
  return window.__info;
})();

// 合成一个方案，返回各尺寸 dataURL
window.__render = async (opts) => {
  const S = 1024;
  const base = document.createElement('canvas');
  base.width = base.height = S;
  const b = base.getContext('2d');
  b.imageSmoothingEnabled = true;
  b.imageSmoothingQuality = 'high';

  const { minX, minY, maxX, maxY, bw, bh } = window.__info.bbox;

  // 底色
  if (opts.mode === 'dark') {
    const g = b.createLinearGradient(0, 0, S, S);
    g.addColorStop(0, '#26486f');
    g.addColorStop(0.55, '#1e3a5f');
    g.addColorStop(1, '#13202f');
    b.fillStyle = g;
    b.beginPath();
    b.roundRect(0, 0, S, S, S * 0.22);
    b.fill();
  } else if (opts.mode === 'light') {
    b.fillStyle = '#ffffff';
    b.beginPath();
    b.roundRect(0, 0, S, S, S * 0.22);
    b.fill();
  }

  // 头部：等比放进画布，留 pad 边距
  const pad = S * (opts.pad ?? 0.10);
  const box = S - pad * 2;
  const scale = Math.min(box / bw, box / bh) * (opts.zoom ?? 1);
  const dw = bw * scale, dh = bh * scale;
  const dx = (S - dw) / 2;
  const dy = (S - dh) / 2 + S * (opts.offsetY ?? 0);

  if (opts.clipRound) {
    b.save();
    b.beginPath();
    b.roundRect(dx, dy, dw, dh, Math.min(dw, dh) * 0.22);
    b.clip();
  }

  const src = opts.useCut !== false ? window.__cutCanvas : null;
  // 深底上机身也是深蓝，会「陷进」背景。给头像加一圈白色柔光把它托起来
  if (opts.glow) {
    b.save();
    b.shadowColor = 'rgba(200,225,255,0.30)';
    b.shadowBlur = S * 0.085;
  }
  if (src) {
    b.drawImage(src, minX, minY, bw, bh, dx, dy, dw, dh);
  } else {
    const orig = new Image();
    orig.src = SRC;
    await orig.decode();
    b.drawImage(orig, minX, minY, bw, bh, dx, dy, dw, dh);
  }
  if (opts.glow) b.restore();

  if (opts.clipRound) b.restore();

  // 描边（浅底方案用）
  if (opts.stroke) {
    b.strokeStyle = 'rgba(30,58,95,.55)';
    b.lineWidth = S * 0.012;
    b.beginPath();
    b.roundRect(dx, dy, dw, dh, Math.min(dw, dh) * 0.22);
    b.stroke();
  }

  const out = {};
  for (const s of SIZES) {
    const c2 = document.createElement('canvas');
    c2.width = c2.height = s;
    const x = c2.getContext('2d');
    x.imageSmoothingEnabled = true;
    x.imageSmoothingQuality = 'high';
    x.drawImage(base, 0, 0, s, s);
    out[s] = c2.toDataURL('image/png');
  }
  return out;
};

// 对比图：三个方案 + 32px 实际像素
window.__compare = async (list, labels) => {
  const W = 1320, H = 720, COL = W / list.length;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#f5f7fa';
  ctx.fillRect(0, 0, W, H);
  for (let i = 0; i < list.length; i++) {
    const img = new Image(); img.src = list[i].big; await img.decode();
    const cx = COL * i + COL / 2;
    ctx.save();
    ctx.shadowColor = 'rgba(30,58,95,.18)'; ctx.shadowBlur = 22; ctx.shadowOffsetY = 8;
    ctx.drawImage(img, cx - 130, 50, 260, 260);
    ctx.restore();
    const sm = new Image(); sm.src = list[i].small; await sm.decode();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(sm, cx - 48, 350, 96, 96);
    ctx.fillStyle = '#16293f';
    ctx.font = '600 19px "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(labels[i], cx, 500);
    ctx.fillStyle = '#6b7280';
    ctx.font = '14px "Microsoft YaHei", sans-serif';
    ctx.fillText('32px 实际像素', cx, 528);
  }
  return c.toDataURL('image/png');
};
</script>`;
}

async function main() {
  if (!SRC || !fs.existsSync(SRC)) {
    console.error('[icon] 找不到源图:', SRC);
    app.exit(1);
    return;
  }
  const outRoot = path.join(__dirname, 'icon-out-mascot');
  fs.mkdirSync(outRoot, { recursive: true });

  const dataUrl = 'data:image/png;base64,' + fs.readFileSync(SRC).toString('base64');
  const win = new BrowserWindow({
    width: 400, height: 400, show: false,
    webPreferences: { sandbox: true, contextIsolation: true },
  });
  await win.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(pageHtml(dataUrl)));
  const info = await win.webContents.executeJavaScript('window.__ready');
  console.log('[icon] 原图', info.W, 'x', info.H, '| 去背景像素', info.cutPixels, '| bbox', JSON.stringify(info.bbox));

  const PLANS = {
    // A 深藏青底 + 浅色圆角卡片承托原图（双层结构：外框保品牌，内容忠实原图）
    card: { mode: 'dark', pad: 0.085, useCut: false, clipRound: true },
    // B 深藏青底 + 抠图头像（最干净，但机身深色贴深底，轮廓偏弱）
    cut: { mode: 'dark', pad: 0.055, useCut: true },
    // C 白底 + 抠图头像（浅色壁纸下线框会消失）
    white: { mode: 'light', pad: 0.045, useCut: true },
  };
  const LABELS = { card: 'A 深底+卡片', cut: 'B 深底+抠图', white: 'C 白底+抠图' };

  const previews = [];
  for (const [name, opts] of Object.entries(PLANS)) {
    const res = await win.webContents.executeJavaScript(`window.__render(${JSON.stringify(opts)})`);
    const dir = path.join(outRoot, name);
    fs.mkdirSync(dir, { recursive: true });
    const bufs = {};
    for (const [s, url] of Object.entries(res)) {
      const buf = Buffer.from(url.split(',')[1], 'base64');
      bufs[s] = buf;
      fs.writeFileSync(path.join(dir, `${s}.png`), buf);
    }
    const ico = buildIco(ICO_SIZES.map((s) => ({ size: s, buf: bufs[s] })));
    fs.writeFileSync(path.join(dir, 'icon.ico'), ico);
    console.log(`[icon] ${name}: ico ${ico.length}B, 1024 ${(bufs[1024].length / 1024).toFixed(0)}KB`);
    previews.push({ big: res[512], small: res[32] });
  }

  const cmp = await win.webContents.executeJavaScript(
    `window.__compare(${JSON.stringify(previews)}, ${JSON.stringify(Object.values(LABELS))} )`
  );
  fs.writeFileSync(path.join(outRoot, 'compare.png'), Buffer.from(cmp.split(',')[1], 'base64'));
  console.log('[icon] compare.png 已生成');

  win.destroy();
  app.quit();
}

app.whenReady().then(main).catch((e) => {
  console.error('[icon] 失败', e);
  app.exit(1);
});
