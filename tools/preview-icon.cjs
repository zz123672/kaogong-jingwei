// 生成一张「Windows 上实际长什么样」的预览：
// 浅色/深色两种任务栏底 + 16/24/32/48/64/256 各尺寸真实像素
// 用法: npx electron tools/preview-icon.cjs <icon目录> <输出png>
const { app, BrowserWindow } = require('electron');
const fs = require('node:fs');
const path = require('node:path');

const dir = process.argv[2] || 'tools/icon-out-mascot/white';
const out = process.argv[3] || 'tools/icon-out-mascot/preview.png';
const SIZES = [16, 24, 32, 48, 64, 128, 256];

app.disableHardwareAcceleration();

app.whenReady().then(async () => {
  const win = new BrowserWindow({
    width: 900,
    height: 460,
    show: false,
    backgroundColor: '#ffffff',
    webPreferences: { offscreen: false },
  });

  // 每个尺寸都转成 dataURL 直接塞进页面，避免 file:// 读图限制
  const imgs = {};
  for (const s of SIZES) {
    const p = path.join(dir, `${s}.png`);
    if (fs.existsSync(p)) imgs[s] = 'data:image/png;base64,' + fs.readFileSync(p).toString('base64');
  }

  const row = (bg, label, sub) => `
    <div class="bar" style="background:${bg}">
      <div class="tag" style="color:${bg === '#ffffff' ? '#8a94a6' : '#8fa0b8'}">${label}</div>
      <div class="strip">
        ${SIZES.filter((s) => imgs[s])
          .map(
            (s) => `
          <div class="cell">
            <img src="${imgs[s]}" width="${s}" height="${s}" style="width:${s}px;height:${s}px">
            <span style="color:${bg === '#ffffff' ? '#98a2b3' : '#7d8ca6'}">${s}px</span>
          </div>`
          )
          .join('')}
      </div>
    </div>`;

  const html = `<!doctype html><html><head><meta charset="utf-8"><style>
    *{box-sizing:border-box;margin:0;padding:0}
    body{font:13px/1.5 "Microsoft YaHei",system-ui,sans-serif;background:#f5f7fa;padding:18px}
    .title{font-size:15px;font-weight:600;color:#1e3a5f;margin-bottom:2px}
    .sub{font-size:12px;color:#8a94a6;margin-bottom:14px}
    .bar{border-radius:8px;padding:12px 14px 10px;margin-bottom:10px;border:1px solid rgba(0,0,0,.06)}
    .tag{font-size:11px;margin-bottom:9px}
    .strip{display:flex;align-items:flex-end;gap:20px}
    .cell{display:flex;flex-direction:column;align-items:center;gap:5px}
    .cell img{display:block;image-rendering:auto}
    .cell span{font-size:10px;letter-spacing:.2px}
    .big{display:flex;align-items:center;gap:22px;padding:16px 18px;border-radius:8px;background:#fff;border:1px solid rgba(0,0,0,.06)}
    .big img{width:256px;height:256px}
    .big ul{list-style:none;font-size:12px;color:#4a5568;line-height:2}
    .big li::before{content:"·";color:#1e3a5f;font-weight:700;margin-right:7px}
    .big b{color:#1e3a5f}
  </style></head><body>
    <div class="title">公考经纬 · 应用图标实拍尺寸</div>
    <div class="sub">下面每张图都是该尺寸的真实像素（未缩放），看完就知道任务栏里能不能认出</div>
    ${row('#ffffff', '浅色任务栏 / 资源管理器白底')}
    ${row('#1f2430', '深色任务栏 / 深色壁纸')}
    <div class="big">
      <img src="${imgs[256] || ''}">
      <ul>
        <li><b>256px</b>：桌面快捷方式、安装向导、控制面板列表</li>
        <li><b>32px</b>：任务栏、Alt+Tab</li>
        <li><b>16px</b>：标题栏左上角、列表视图</li>
        <li>白底圆角，机身深蓝 + 青色笑脸，明暗两种底都立得住</li>
      </ul>
    </div>
  </body></html>`;

  await win.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(html));
  await new Promise((r) => setTimeout(r, 900));

  // 按内容高度裁切，不截空白
  const h = await win.webContents.executeJavaScript('document.body.scrollHeight');
  win.setContentSize(900, Math.min(Math.round(h) + 4, 1200));
  await new Promise((r) => setTimeout(r, 500));

  const img = await win.webContents.capturePage();
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, img.toPNG());
  console.log('[preview] 已生成', out);
  app.quit();
});
