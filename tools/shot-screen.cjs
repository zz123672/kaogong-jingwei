/**
 * 抓一张主屏截图（用于核对安装向导语言/界面）
 * 用法：env -u ELECTRON_RUN_AS_NODE npx electron tools/shot-screen.cjs <out.png>
 */
const { app, desktopCapturer, screen } = require('electron');
const fs = require('node:fs');

const out = process.argv[2] || 'screen.png';

app.whenReady().then(async () => {
  const { width, height } = screen.getPrimaryDisplay().size;
  const sources = await desktopCapturer.getSources({
    types: ['screen'],
    thumbnailSize: { width, height },
  });
  if (!sources.length) throw new Error('没有拿到屏幕源');
  fs.writeFileSync(out, sources[0].thumbnail.toPNG());
  console.log('[shot] ->', out, width + 'x' + height);
  app.quit();
}).catch((e) => {
  console.error('[shot] failed', e);
  app.exit(1);
});
