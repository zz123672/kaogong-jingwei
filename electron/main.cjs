/**
 * Electron 主进程：把 Express 直接嵌进桌面进程里跑
 * ---------------------------------------------------------------
 * 关键点：
 *   1) DB_PATH 必须在 import app.js **之前** 设好 —— db/index.js 在模块加载时
 *      就把 DB_PATH 算成常量了，晚一步就写到了错误的位置。
 *   2) 首次启动把随包的 prebuilt.db 复制到 userData，之后所有写入都落在这份副本上。
 *      这样重装应用不会冲掉用户数据（除非手动删目录）。
 *   3) 服务只监听 127.0.0.1，端口从 8787 起找空闲的。同网段的人访问不到。
 */
const { app, BrowserWindow, shell, Menu } = require('electron');
const path = require('node:path');
const fs = require('node:fs');
const http = require('node:http');
const net = require('node:net');
const { pathToFileURL } = require('node:url');

const isDev = !app.isPackaged;
let server = null;
let mainWindow = null;

/** 窗口/任务栏图标。打包后 electron/assets 在 asar 里，Electron 能直接读 asar 内的 png。 */
const APP_ICON = path.join(__dirname, 'assets', 'icon.png');

/** 端口探测：从 8787 开始往上找。
 *  注意不能用「尝试 listen」来判断——Windows 允许 0.0.0.0:8787 和 127.0.0.1:8787
 *  同时存在，listen 会误判为空闲。改成实际连一下，能连上就说明有人在用。 */
function isPortFree(port) {
  return new Promise((resolve) => {
    const s = net.connect({ port, host: '127.0.0.1' });
    const done = (v) => { try { s.destroy(); } catch { /* ignore */ } resolve(v); };
    s.once('connect', () => done(false));
    s.once('error', () => done(true));
    setTimeout(() => done(true), 700);
  });
}

async function pickPort(start = 8787, tries = 20) {
  for (let p = start; p < start + tries; p += 1) {
    if (await isPortFree(p)) return p;
  }
  throw new Error('本地端口全部被占用，无法启动服务');
}

/** 桌面端排查问题用：Windows 下 console 看不到，同时写一份到 userData */
function log(...args) {
  const line = new Date().toISOString().slice(11, 19) + ' ' + args.join(' ');
  console.log(line);
  try {
    fs.appendFileSync(path.join(app.getPath('userData'), 'desktop.log'), line + '\n');
  } catch { /* 日志失败不影响启动 */ }
}

/**
 * 预置数据库放到 userData。
 * 打包后 prebuilt.db 走 extraResources 放在 resources/ 下（不进 asar，
 * 24MB 的二进制没必要塞进归档再解出来）；开发时直接用仓库里那份。
 */
function resolveDbPath() {
  const dir = app.getPath('userData');
  fs.mkdirSync(dir, { recursive: true });
  const target = path.join(dir, 'app.db');
  if (!fs.existsSync(target)) {
    const seed = app.isPackaged
      ? path.join(process.resourcesPath, 'prebuilt.db')
      : path.join(app.getAppPath(), 'server/data/prebuilt.db');
    if (!fs.existsSync(seed)) {
      throw new Error('安装包缺少预置数据库：' + seed);
    }
    fs.copyFileSync(seed, target);
    log('[desktop] 已把预置数据库复制到', target);
  } else {
    log('[desktop] 使用已有数据库', target);
  }
  return target;
}

/** 用户配置（目前只有 DeepSeek Key），存在 userData，不进安装包 */
function loadUserConfig() {
  const file = path.join(app.getPath('userData'), 'config.json');
  if (!fs.existsSync(file)) return {};
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return {};
  }
}

async function bootServer() {
  const dbPath = resolveDbPath();
  // 必须在 import 之前设置：db/index.js 在加载时就把路径固化了
  process.env.DB_PATH = dbPath;

  /**
   * app.js 顶部有 `import 'dotenv/config'`，它读的是 process.cwd()/.env。
   * 打包后 cwd 可能是安装目录、也可能是任意位置，会让「AI 能不能用」随启动目录变化。
   * 所以打包后把 dotenv 指到一个固定（通常不存在）的位置，AI 状态只由 config.json 决定。
   */
  if (app.isPackaged) {
    process.env.DOTENV_CONFIG_PATH = path.join(app.getPath('userData'), '.env');
  }

  // 服务端「AI 设置」接口要能写回这份配置，路径由主进程告知
  process.env.GK_CONFIG_PATH = path.join(app.getPath('userData'), 'config.json');

  const cfg = loadUserConfig();
  if (cfg.deepseekApiKey && !process.env.DEEPSEEK_API_KEY) {
    process.env.DEEPSEEK_API_KEY = cfg.deepseekApiKey;
  }

  const appRoot = app.getAppPath();
  const entry = pathToFileURL(path.join(appRoot, 'server/src/app.js')).href;
  const { createApp } = await import(entry);
  const expressApp = createApp();

  const port = await pickPort(8787);
  server = http.createServer(expressApp);
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, '127.0.0.1', resolve);
  });
  log('[desktop] 本地服务已启动 http://127.0.0.1:' + port, '| AI:', Boolean(process.env.DEEPSEEK_API_KEY));
  return port;
}

function createWindow(port) {
  mainWindow = new BrowserWindow({
    width: 1320,
    height: 880,
    minWidth: 960,
    minHeight: 640,
    title: '公考经纬',
    icon: APP_ICON,
    backgroundColor: '#f7f8fa',
    show: false,
    autoHideMenuBar: true,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  mainWindow.once('ready-to-show', () => mainWindow.show());
  mainWindow.loadURL(`http://127.0.0.1:${port}`);

  mainWindow.webContents.on('did-finish-load', () => {
    log('[desktop] 页面加载完成', mainWindow.webContents.getURL());
  });
  mainWindow.webContents.on('did-fail-load', (_e, code, desc, url) => {
    log('[desktop] 页面加载失败', code, desc, url);
  });

  // 调试用：GK_CAPTURE=<路径> 启动后自动截一张窗口图，方便在无头/远程环境下核对渲染结果
  //        GK_DUMP=<路径> 同时导出页面文本与关键 localStorage 值，用来判断「没显示」是渲染问题还是状态问题
  if (process.env.GK_CAPTURE) {
    mainWindow.webContents.once('did-finish-load', () => {
      setTimeout(async () => {
        try {
          if (process.env.GK_DUMP) {
            const info = await mainWindow.webContents.executeJavaScript(
              `JSON.stringify({
                url: location.href,
                localStorage: (() => { try { return localStorage.getItem('gk_welcomed_v1'); } catch (e) { return 'THROW:' + e.name; } })(),
                text: document.body.innerText.slice(0, 800)
              }, null, 2)`
            );
            fs.writeFileSync(process.env.GK_DUMP, info, 'utf8');
            log('[desktop] 已导出页面文本', process.env.GK_DUMP);
          }
          const img = await mainWindow.webContents.capturePage();
          fs.writeFileSync(process.env.GK_CAPTURE, img.toPNG());
          log('[desktop] 已截图', process.env.GK_CAPTURE);
        } catch (e) {
          log('[desktop] 截图失败', e.message);
        }
      }, 2600);
    });
  }

  // 站外链接（官网原文）交给系统浏览器，不在应用里开新窗口
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (!url.startsWith(`http://127.0.0.1:${port}`)) {
      shell.openExternal(url);
      return { action: 'deny' };
    }
    return { action: 'allow' };
  });

  // 应用内跳转到站外（location.href）也拦下来
  mainWindow.webContents.on('will-navigate', (e, url) => {
    if (!url.startsWith(`http://127.0.0.1:${port}`)) {
      e.preventDefault();
      shell.openExternal(url);
    }
  });

  mainWindow.on('closed', () => { mainWindow = null; });
}

// 只允许一个实例：第二次双击图标时，把已有窗口提到前面
if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  app.whenReady().then(async () => {
    Menu.setApplicationMenu(null);
    /**
     * Windows 任务栏按 AppUserModelID 分组并取图标。
     * 不设的话，任务栏会把窗口归到 electron.exe 名下，图标显示成默认原子球，
     * 和 exe 上的自定义图标对不上。
     */
    if (process.platform === 'win32') app.setAppUserModelId('com.zz123672.kaogong-jingwei');
    try {
      const port = await bootServer();
      createWindow(port);
    } catch (err) {
      console.error('[desktop] 启动失败', err);
      const { dialog } = require('electron');
      dialog.showErrorBox('启动失败', String(err && err.message ? err.message : err));
      app.quit();
    }

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0 && server) {
        const addr = server.address();
        createWindow(addr && addr.port ? addr.port : 8787);
      }
    });
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit();
  });

  app.on('before-quit', () => {
    if (server) {
      server.close();
      server = null;
    }
  });
}

if (isDev) {
  // 开发时方便看渲染进程报错
  app.on('web-contents-created', (_e, contents) => {
    contents.on('render-process-gone', (_ev, details) => {
      console.error('[desktop] 渲染进程异常', details);
    });
  });
}
