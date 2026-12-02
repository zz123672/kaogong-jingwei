/**
 * 校对打包产物：读取 exe 的系统文件图标 + 版本信息
 * 用法：env -u ELECTRON_RUN_AS_NODE npx electron tools/verify-exe.cjs <exe> <out.png>
 */
const { app } = require('electron');
const fs = require('node:fs');
const path = require('node:path');

const exePath = process.argv[2];
const outPath = process.argv[3] || path.join(__dirname, 'exe-icon.png');

app.whenReady().then(async () => {
  const img = await app.getFileIcon(exePath, { size: 'large' });
  fs.writeFileSync(outPath, img.toPNG());
  console.log('[verify] icon ->', outPath, img.getSize());
  app.quit();
}).catch((e) => {
  console.error('[verify] failed', e);
  app.exit(1);
});
