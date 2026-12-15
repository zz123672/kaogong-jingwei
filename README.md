# 公考经纬（考公信息助手 · 国考为主 + 已收录省份省考扩展）

一个可独立运行、可部署上线的考公信息工具。核心是四件事：

1. **官方信息结构化**：19426 个国考职位的真实职位表 + 2021–2026 六年合格线 + 浙江省考合格线，每条都能点回官网原文，并标注采集日期。
2. **AI 解读带出处**：政策问答只依据入库的官方原文，检索不到就拒答；出处由**后端强制拼接**，模型改不掉。
3. **个人状态可跟踪**：邮箱注册登录后，我的条件、职位匹配、收藏岗位的 8 态报名状态机、待办与提问历史全部绑在账号上，换设备也在。
4. **反馈闭环**：任意数据条目可反馈「信息有误/过期」，状态 待处理 → 已采纳 → 已修复，站内可见，后台可改。

### 界面结构（全站统一）

固定顶部导航：首页 | 职位匹配 | 政策解读 | 时间线 | 博客交流 | 数据来源，右侧「开始匹配」。
内容区最大宽度 1100px，主色 `#1e3a5f`，背景 `#f5f7fa`，卡片 8px 圆角、按钮 6px 圆角。

> **提交物导航**：安装包 `dist-app/公考经纬-Setup-1.0.0.exe`｜
> 演示视频脚本 [`docs/视频演示脚本.md`](docs/视频演示脚本.md)｜
> 迭代对应关系见「四·补」｜真伪边界见「四」和「八」。

| 路由 | 页面 | 说明 |
|---|---|---|
| `/` | 首页 | 只做导航中枢：主标题 + 4 张功能卡 + 已收录范围条，不放表单与热门问题 |
| `/match` | 职位匹配 | 条件录入 + 可报/待确认/不可报三档 + 收藏 |
| `/policy` | 政策解读 | 对话式提问 + 强制出处块 + 提问历史（落库） |
| `/timeline` | 时间线 | 国考/浙江省考切换 + 纵向时间轴 + 待办 |
| `/blog` | 博客交流 | 国考/省考分区 + 非官方提示条 + 先审后发 |
| `/sources` | 数据来源 | 明细表 + 已收录范围 + 暂未覆盖清单 |
| `/login` | 登录 / 注册 | 邮箱 + 密码；未登录也能用，登录后数据跟着账号走 |
| `/reset` | 找回密码 | 邮箱收一次性链接 → 设置新密码 → 自动登录 |
| `/changelog` | 更新日志 | v1–v5 五轮迭代 |
| `/positions`、`/cutoffs`、`/favorites`、`/feedback`、`/admin` | 次级页 | 从功能页进入，不占导航位 |

每条官方信息旁固定渲染「查看原文」（新标签打开）与「反馈问题」；UGC 区顶部固定「非官方」提示条。

---

## 一、5 分钟跑起来

```bash
# 1. 安装依赖（根目录装后端，web 目录装前端）
npm install
cd web && npm install && npm run build && cd ..

# 2. 初始化数据库（建表 + 灌入职位表/合格线/时间线/政策原文）
npm run seed

# 3. 启动（生产模式：Express 同时托管 API 和前端静态文件）
npm start
# → http://localhost:8787
```

开发模式（前后端分离 + 热更新）：

```bash
npm run dev
# 后端 http://localhost:8787，前端 http://localhost:5173（/api 已配置代理）
```

### 桌面应用（Windows）

#### 直接安装（不装 Node 也能用）

**下载**：GitHub Releases → <https://github.com/zz123672/kaogong-jingwei/releases/tag/v1.0.0>
（附件 `Gongkao-Jingwei-Setup-1.0.0.exe`，130MB）。源码目录里也有一份：
`dist-app/公考经纬-Setup-1.0.0.exe`（同一文件，只是附件名用了拼音，GitHub API 不接受中文附件名）。

双击 → 中文安装向导 → 选目录 → 安装完成，
桌面和开始菜单出现「公考经纬」。**装在当前用户目录下，不需要管理员权限**。

- 首次运行 Windows 会弹「Windows 已保护你的电脑」——安装包没有数字签名（个人开发买不起
  一年上千元的代码签名证书），点「更多信息 → 仍要运行」即可，不是文件损坏。
  **签名只影响这一个提示，不影响下载和安装**；下载完想确认文件没被篡改，可校验 SHA256：

  ```
  333f584ae61dd4521a22692a6b285b11f8f15df5680d724faa078ebdf9468e29
  ```

  PowerShell 里 `Get-FileHash .\Gongkao-Jingwei-Setup-1.0.0.exe -Algorithm SHA256` 对一下即可
  （136,972,153 字节 / 130.7 MB）。
- 卸载：`设置 → 应用 → 公考经纬`，或安装目录里的 `Uninstall 公考经纬.exe`。
  **卸载不删数据**，`%APPDATA%\kaogong-assistant\` 下的 `app.db` 和 `config.json` 会留着，
  重装后收藏、待办、账号都还在。
- 装完不联网也能用：职位表、合格线、政策原文都在随包的 `prebuilt.db`（25.8MB）里，
  首次启动复制一份到用户目录，之后读写都落在那份副本上。

#### 从源码构建

```bash
npm run prebuilt      # 把开发库导出成单文件预置库（数据更新后重跑）
npm run build         # 构建前端
npm run dev:desktop   # 以 Electron 启动，直接看桌面效果
npm run dist          # 出安装包 → dist-app/公考经纬-Setup-1.0.0.exe
```

> 打包要联网下载 Electron 运行时（约 135MB）和 rcedit / 7zip / NSIS 三个工具包。国内两个镜像都要设，
> 只设第一个仍会卡在工具包下载上（表现为 `Timeout awaiting 'request' for 600000ms`）：
>
> ```bash
> export ELECTRON_MIRROR=https://npmmirror.com/mirrors/electron/
> export ELECTRON_BUILDER_BINARIES_MIRROR=https://npmmirror.com/mirrors/electron-builder-binaries/
> ```
>
> 打包完可以先跑 `npm run dist:dir` 出免安装目录版，`dist-app/win-unpacked/公考经纬.exe` 双击即用。
> 若上一次的 `win-unpacked` 还在，electron-builder 会先删再建——删大量文件可能被杀毒软件
> 或系统保护拦住，报 `EPERM/EBUSY` 时把 `dist-app` 整个删掉重跑，或临时换输出目录：
> `npx electron-builder --win nsis --config.directories.output=D:\gk-build`。

**应用图标**是站内那个戴学士帽的机器人头像：白底圆角 + 抠图头像，产物 `build/icon.ico`
（含 16→256 共 8 个尺寸，内嵌 PNG 格式）会被打进 exe、安装包、快捷方式、任务栏和开始菜单。

```bash
# 从一张原始 PNG 生成图标（自动去白底、去白边残留，再光栅化到各尺寸）
env -u ELECTRON_RUN_AS_NODE npx electron tools/make-icon-mascot.cjs <原始图片路径>
```

脚本会同时出 `tools/icon-out-mascot/{card,cut,white}/` 三套方案和一张 `compare.png` 对比图。
换方案只需把对应目录的 `icon.ico` 覆盖到 `build/icon.ico`，同时把 `256.png` 覆盖到
`electron/assets/icon.png`（窗口/任务栏用的是这一份）。当前采用 `white`（白底 + 抠图）。

早期的几何图形版本（经纬球 / 定位靶 / 字标）保留在 `tools/make-icon.cjs`，可作备选。

**桌面版的 AI Key 不放在安装包里。** 打包后应用不读工作目录的 `.env`（否则「AI 能不能用」
会随从哪个目录启动而变），只认配置文件：

```json
// %APPDATA%\kaogong-assistant\config.json
{ "deepseekApiKey": "sk-..." }
```

没有这个文件也能用，全站按「未配置 Key」降级（原文照录 / 只用规则引擎），页面上有明确标注。

**给别人的安装包怎么配 Key**：在软件里打开「设置」（页脚有入口，政策页的提示里也有链接），
粘贴自己的 DeepSeek API Key，保存后立即生效、不用重启。Key 只写进本机
`%APPDATA%\kaogong-assistant\config.json`，接口只回前 5 位和后 4 位，不回传完整值；
也可以手动编辑上面那个 json 文件，效果相同。清除 Key 后退回降级模式。

桌面版把 Express 嵌在 Electron 主进程里，窗口访问 `http://127.0.0.1:8787`
（端口被占用时自动换 8788、8789…，最多试 20 个）。服务只监听 127.0.0.1，同网段访问不到。

数据库不读仓库里那份：首次启动时把随包的 `prebuilt.db` 复制到
`%APPDATA%\kaogong-assistant\app.db`，之后所有写入落在这份副本上。所以**重装应用不会冲掉用户数据**
（卸载时也不会删，除非手动清目录）。

> 原生模块：`better-sqlite3` v13 是 Node-API 实现，`prebuilds/win32-x64.node`
> 在 Electron 下可直接加载，**不需要 `electron-rebuild`，也不需要装 Visual Studio 编译工具**。
> 项目里的 `rebuild:native` 脚本留着，是为了将来换回 ABI 绑定的模块时备用。
>
> 预置库必须用 `npm run prebuilt` 生成，不能直接复制 `app.db`：开发库是 WAL 模式，
> 实测主文件 28MB 时 `-wal` 里还压着 27MB，直接复制会丢一半数据。脚本会先
> `wal_checkpoint(TRUNCATE)` 再用 `VACUUM INTO` 导出单文件，同时清掉开发期产生的
> 匿名用户与测试收藏。

> `npm run seed` 会自动读取 `server/data/raw/positions-2027-national.xls`（官方招考简章原件），
> 导入 19426 条职位（35691 人），并校验数量。重复执行会**清空业务表后重建**（个人状态也会清空）。
> Docker 镜像只在 `DB_PATH` 指向的数据库文件不存在时才灌数据，重新部署不会覆盖线上数据。

### 不配 API Key 也能跑

`DEEPSEEK_API_KEY` 为空时：

- 政策问答 → 降级为「原文检索 + 原文照录」，页面上明确标「未启用 AI · 原文照录」，**不伪造解读**；
- 职位匹配 → 只用确定性规则引擎，页面上标注「规则引擎」（AI 复核那一步会被跳过）；
- 帖子摘要 → 降级为规则摘要，标「规则摘要（未启用 AI）」。

配置 Key 后无需改代码，自动切换为 DeepSeek。

---

## 二、环境变量

复制 `.env.example` 为 `.env`：

| 变量 | 必填 | 说明 |
|---|---|---|
| `PORT` | 否 | 默认 `8787` |
| `DB_PATH` | 否 | SQLite 文件路径，默认 `server/data/app.db`；部署到带持久卷的平台时指向卷内路径 |
| `DEEPSEEK_API_KEY` | 否 | DeepSeek 密钥。**只在服务端进程内使用**，任何接口都不会返回给浏览器 |
| `DEEPSEEK_MODEL` | 否 | 默认 `deepseek-flash` |
| `DEEPSEEK_BASE_URL` | 否 | 默认 `https://api.deepseek.com` |
| `ADMIN_TOKEN` | 否 | 反馈后台令牌（请求头 `x-admin-token`），默认 `kaogong-admin`，**上线请务必改掉** |
| `COOKIE_SECURE` | 否 | 走 HTTPS 时设 `1` |

DeepSeek 的调用方式严格按官方 Node.js 示例：

```js
const openai = new OpenAI({ baseURL: 'https://api.deepseek.com', apiKey: process.env.DEEPSEEK_API_KEY });
const completion = await openai.chat.completions.create({ messages, model: 'deepseek-flash', stream: true });
```

前端从不直接调用 DeepSeek，只调用自己的 `POST /api/chat`（SSE 流式）。

---

## 三、部署

### 3.1 Railway（推荐，SQLite 有持久卷）

1. 把仓库推到 GitHub，在 Railway「New Project → Deploy from GitHub repo」选择本仓库；
2. Railway 会读取 `railway.json` + `Dockerfile` 自动构建；
3. 在 **Variables** 里加 `DEEPSEEK_API_KEY`、`ADMIN_TOKEN`；
4. 在 **Volumes** 里加一个卷，挂载路径填 `/data`（`Dockerfile` 已把 `DB_PATH` 设为 `/data/app.db`）；
5. 部署完成后访问分配的域名，`/api/health` 应返回 `{"ok":true,...}`。

> 容器启动命令是 `node server/scripts/seed.js && node server/src/index.js`，首次启动自动建库灌数据；
> 有持久卷时重启不会重复灌（seed 会重建，如需保留线上数据请把启动命令改为只跑 `index.js`）。

### 3.2 Render

新建 **Web Service** → Runtime 选 Docker → 添加 Disk（Mount Path `/data`，大小 1GB）→
环境变量同上。Health Check Path 填 `/api/health`。

### 3.3 本地 Docker

```bash
docker build -t kaogong .
docker run -p 8787:8787 -v kaogong-data:/data \
  -e DEEPSEEK_API_KEY=sk-xxx -e ADMIN_TOKEN=your-token kaogong
```

### 3.4 Vercel / Netlify（有前提，请先读）

这两个平台是 Serverless，**文件系统只读且实例之间不共享**，SQLite 写不进去，「刷新不丢数据」会失效。
如果一定要上 Vercel，需要把存储层换成 Turso（libSQL）或 Postgres：

1. `npm i @libsql/client`，把 `server/src/db/index.js` 里的 `better-sqlite3` 换成 `@libsql/client`（API 类似，但事务写法需改为 `batch`）；
2. 用 `vercel.json` 把 `/api/*` 指向 `server/src/app.js` 的 Express 实例（或改写为 `api/` 目录下的 Serverless Function）；
3. 环境变量加 `TURSO_DATABASE_URL`、`TURSO_AUTH_TOKEN`。

本项目的默认形态是「单进程 + SQLite 文件」，为的就是能一条命令在任意 VPS/Docker 上跑起来。**不建议**为了 Serverless 而牺牲数据持久化。

---

## 四、数据来源与真实性边界

| 数据 | 来源 | 收录方式 |
|---|---|---|
| 2027 国考职位表（19426 个职位 / 35691 人） | 国家公务员局《2027 年度招考简章》，原址 `http://bm.scs.gov.cn/kl2027` | 官方文件的公开镜像导入（`server/data/raw/positions-2027-national.xls`），字段未增删，数据状态标为 `mirror`（官方简章镜像导入） |
| 2021–2026 国考合格线 | 国家公务员局公告（人民网/央广网/中国青年网等转载原文） | 逐条录入，附原文链接与发布日期 |
| 2026 浙江省考合格线 | 浙江省公务员局公告 | 逐条录入，附原文链接与发布日期 |
| 2027 国考公告、报考指南全文 | 国家公务员局（报考指南为税务机关政府信息公开转载） | 全文入库，按问答切分为 130 个可检索知识块 |
| 2027 国考时间节点 | 《2027 年度考试录用公务员公告》原文 | 6 个已公布节点；成绩/面试标为「待公布」，不预测日期 |

**明确不做的事**：

- 不编造职位数据、不编造分数线、不编造官网链接；
- 不做「报录比/竞争比」（官方不统一公开），也不拿第三方整理数据冒充官方；
- 不承诺「全国全量」，未收录的在站内显示「暂未覆盖」；
- 不基于用户帖子生成事实性结论；
- AI 回答检索不到官方依据时**直接拒答**，不用常识补全。

站内「数据来源说明」页把上述边界逐条写出来了。

---

## 四·补、代码提交与三轮迭代的对应关系

仓库里三个提交按「数据层 / 服务端与 AI / 前端与部署」分组，与站内「更新日志」页的 v1–v3 对应：

| 提交 | 对应迭代 | 内容 |
|---|---|---|
| `ad94f2e` | v1 | 表结构、官方数据导入、合格线、来源与采集日期 |
| `3980d9e` | v2 | DeepSeek 接入、政策问答强制出处、职位匹配、反馈闭环 |
| `3bcee85` | v3 | 时间线倒计时、报名状态机、博客区、前端界面与部署配置 |

> 说明：三个提交是**按功能层分组**的一次性归档，不是严格按时间顺序的开发过程；站内更新日志页记录的是产品迭代的依据与改动，二者含义不同，不混用。

## 五、AI 免责声明是怎么"强制"的

`server/src/services/guard.js` 是唯一出口：

```
模型输出 → stripModelDisclaimer()（剥离模型自写的免责声明/伪造引用）
        → buildFooter(sources)（用服务端检索到的官方原文生成出处清单）
        → 拼在正文末尾返回
```

- 出处列表来自数据库（`documents` 表），**不采信模型给的任何链接**；
- 流式输出时尾部保留 300 字符缓冲，结束时对缓冲区做同样的剥离，再补声明；
- 前端 `Disclaimer` 组件把这段渲染成「系统追加」锁形标记 + 可点出处，正文里不会出现第二份免责声明；
- 每次调用写 `ai_logs`（输入摘要、输出摘要、出处 JSON、声明全文、耗时），可审计。

---

## 六、目录结构

```
kaogong-assistant/
├── electron/
│   └── main.cjs                 Electron 主进程：嵌 Express、DB 落 userData、只监听 127.0.0.1
├── server/
│   ├── src/
│   │   ├── app.js               Express 应用（API + 静态托管 + 匿名会话）
│   │   ├── index.js             启动入口
│   │   ├── db/{schema.sql,index.js}
│   │   ├── routes/              meta / positions / cutoffs / timeline / chat /
│   │   │                        profile / match / favorites / todos / blog / feedbacks / auth
│   │   └── services/            deepseek / guard / retrieval / matcher / statemachine / auth / mailer
│   ├── data/
│   │   ├── *.json               数据源、原文、合格线、时间线、迭代记录
│   │   ├── raw/                 官方原件（招考简章 xls、报考指南全文 txt）
│   │   ├── app.db               SQLite 开发库（seed 生成，不入库）
│   │   └── prebuilt.db          随包的预置库（make-prebuilt 生成，不入库）
│   └── scripts/                 seed.js / import-positions.js / make-prebuilt.js
├── web/src/
│   ├── pages/                   Home / Match / Policy / Timeline / Blog / PostDetail /
│   │                            PostNew / Sources / Changelog / Positions / PositionDetail /
│   │                            Cutoffs / Favorites / MyFeedback / Admin / Login / Reset
│   ├── components/              Layout / Icons / ui（Badge、SourceLine、Disclaimer、FeedbackDialog…）
│   │                            AssistantMascot（智能体「经纬」，视频 + 表情图，四种状态）
│   ├── assets/mascot/           形象视频（greet.mp4/webm）、静帧与三张表情图
│   └── lib/                     api / format / auth（AuthProvider、useAuth）
├── web/public/fonts/            标题用思源宋体子集（woff2，19KB）
├── Dockerfile · railway.json · .env.example
```

### 关于智能体形象「经纬」

首页那个戴学士帽的机器人取自已渲染的设计稿视频（`web/src/assets/mascot/`），
不是 SVG 也不是远程图片，首次加载会下载约 0.8MB 的视频。

- 视频是**纯白底**，靠最外层 `mix-blend-mode: darken` 让白底在浅灰页面上"消失"。
  这个类必须加在最外层元素上——中间任意一层加了 `transform` / `filter` / `opacity`
  都会新建层叠上下文、隔离混合，白框会立刻露出来（`Home.jsx` 里对此有注释）。
- 交互：鼠标移入播放挥手；移出时如果手在高位，跳到 5.04s 的「放下」段自然落回，
  而不是跳回 0 造成突跳（见 `AssistantMascot.jsx` 的 `T_LOWER_START`）。
- 鼠标跟随做的是位移 7px + 3°–6° 的 3D 倾斜，用 `requestAnimationFrame` 缓动，不做弹性回弹。
- `mood` 传 `think` / `loading` / `error` 时换成对应表情整图，可用于问答等待与失败态；
  但**跟随与挥手仍在**，动画在系统「减少动态效果」下整体关闭。

### 关于标题字体

首页标题用思源宋体（Noto Serif SC 600），但**只打包了站内实际用到的 123 个字**，
`web/public/fonts/noto-serif-sc-title.woff2` 仅 19KB，不引入 1.5MB 全量中文字库。

改标题文字时，若出现新字会回退到系统衬线（SimSun / Songti SC），不会乱码但字形不一致。
需要重新生成子集时：

```bash
pip install fonttools brotli
# 把 --text 换成新标题里出现的所有字
python -m fontTools.subset 源字体.woff2 --text="国考职位匹配政策解读时间线提醒" \
  --flavor=woff2 --output-file=web/public/fonts/noto-serif-sc-title.woff2
```

## 七、主要接口

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/api/positions` | 职位筛选（专业/学历/政治面貌/应届/基层/关键词），按"我的条件"语义过滤 |
| GET | `/api/positions/:id` | 职位详情 + 简章出处 + 该条反馈 |
| GET | `/api/cutoffs` | 国考 6 年 + 浙江省考合格线 |
| GET | `/api/province-scores` | 省考进面分（未收录时 `covered:false` + 原因） |
| GET | `/api/timeline` · `/api/timeline/cycles` | 时间节点 + 阶段判定 + 倒计时；可切换的考试批次 |
| POST | `/api/chat` | 政策问答，**SSE 流式**，`meta/token/disclaimer/saved/done` 事件 |
| POST | `/api/chat/sync` | 同上，非流式（便于测试） |
| GET | `/api/chat/history` | 我的提问历史（按匿名会话隔离，落库） |
| POST | `/api/chat/history/:id/helpful` | 这条回答有用 / 没用（落库） |
| GET/PUT | `/api/profile` | 我的条件 |
| POST | `/api/match` | 职位匹配（规则 + 可选 DeepSeek 复核） |
| GET | `/api/favorites` · PATCH `/api/favorites/:id` | 收藏 + 8 态状态机 |
| GET/POST/PATCH | `/api/todos` | 待办（可从时间节点一键生成） |
| GET/POST | `/api/posts` · `/api/posts/:id/comments` | 交流区（UGC，先审后发） |
| GET | `/api/admin/posts?status=pending` | 待审核帖子（`x-admin-token`） |
| PATCH | `/api/posts/:id` | 帖子状态机：草稿→待审核→已发布→已屏蔽；退回时附审核意见 |
| POST | `/api/posts/:id/summary` | 长帖摘要（AI 或规则，标「基于用户原帖」） |
| POST/GET | `/api/feedbacks` · `/api/feedbacks/mine` | 反馈闭环 |
| GET/PATCH | `/api/admin/feedbacks` | 反馈后台（`x-admin-token`） |
| GET | `/api/meta/coverage` · `/api/meta/sources` · `/api/meta/changelog` | 已收录范围 / 数据来源 / 更新日志 |
| GET | `/api/auth/me` | 当前身份；未注册时 `registered:false` |
| POST | `/api/auth/register` | 邮箱注册（把当前匿名用户升级为账号，原数据保留） |
| POST | `/api/auth/login` | 登录，成功换发新 token，旧 token 立即失效 |
| POST | `/api/auth/logout` | 退出，清除会话 cookie |
| POST | `/api/auth/forgot` | 申请重置链接（邮箱未注册也返回同样结果，防探测） |
| GET | `/api/auth/reset/check?token=` | 校验链接是否有效，返回脱敏邮箱 |
| POST | `/api/auth/reset` | 用一次性令牌设置新密码，成功后直接登录 |

---

### 账号与密码

- 密码用 `node:crypto` 的 **scrypt**（N=16384, r=8, p=1）加盐哈希，存成 `scrypt$N$r$p$salt$hash`；
  参数随哈希一起存，以后调高强度，老密码仍能验证。服务端不保存明文，接口也不返回哈希。
- 注册是**升级当前匿名用户**而不是新建一行，`users.id` 不变 —— 所以注册前产生的收藏、
  8 态报名状态、待办、提问历史会自动归到这个账号下，不需要迁移脚本。
- 登录成功换发新 token 并写回 cookie，旧 token 立刻失效。
- 邮箱不区分大小写（统一小写存储）；「邮箱不存在」与「密码错误」返回同一句提示，
  避免被用来探测哪些邮箱注册过；同一 IP + 邮箱连续失败 5 次锁 10 分钟。
- 未登录仍可完整使用全站（匿名身份），只是数据绑在本机 cookie 上。

### 找回密码

流程是「申请链接 → 打开链接 → 设新密码」，不引入额外服务：

1. `POST /api/auth/forgot` 生成 32 字节随机令牌，数据库**只存 sha256**（`password_resets.token_hash`），
   有效期 30 分钟、一次一用；重新申请会作废旧链接。
2. 服务端邮件里带 `PUBLIC_BASE_URL/reset?token=…`。SMTP 在 `.env` 里配置
   （`SMTP_HOST`/`SMTP_PORT`/`SMTP_USER`/`SMTP_PASS`/`MAIL_FROM`，QQ、163 邮箱填授权码即可）。
3. **没配 SMTP 也能跑**：页面直接给出「打开重置链接」按钮（预览模式），方便本地演示；
   生产环境默认不回传链接，除非显式设 `MAIL_PREVIEW=1`。
4. 改完密码立即换发新 token 并登录，其它设备上的旧会话同时失效。
5. 邮箱不存在时也返回同样的成功文案，避免这个接口变成账号探测器；
   同一 IP 10 分钟最多 5 次、同一邮箱 60 秒 1 次，超出返回 429。

## 八、已知限制

1. **省考进面分暂未收录**：需从各招录单位面试名单逐职位提取，站内明确显示「暂未覆盖」，不做假数据填充；
2. **专业匹配不做学科目录推断**：规则只判字面命中，未命中进「待确认」，避免误杀；准确判断仍需对照教育部专业目录或致电招录机关；
3. **职位表是镜像文件**：官方原件在专题网站「相关下载」里，本产品导入的是公开镜像，标为 `mirror` 而非 `verified`，并在 UI 上写明；
4. **账号体系不含邮箱验证**：注册只校验格式，不发验证邮件（`email_verified` 字段留作扩展）；找回密码已支持自助重置，但需要配置 SMTP 才会真的发信，未配置时为「页面上直接给链接」的预览模式。不登录也能用，但数据绑在本机 cookie 上，换设备看不到。
5. **没有配 DeepSeek Key 时**：政策解读为原文照录，不生成解读；职位匹配只用规则引擎，AI 复核跳过。页面会明确标注当前引擎。
6. **帖子审核没有通知系统**：作者需在「博客交流 → 只看我发的」里查看审核状态与退回原因。
7. **安装包没有数字签名**：个人开发无法承担代码签名证书（一年上千元），首次运行 Windows 会弹
   「Windows 已保护你的电脑」。点「更多信息 → 仍要运行」即可，不是文件损坏。这一步在演示视频里会录进去。
8. **桌面版的数据不跨设备同步**：数据库在各自的 `%APPDATA%` 下，换电脑看不到之前的收藏与待办；
   导出/导入功能尚未实现。多人共用同一批数据需要走服务器版，与桌面版的定位冲突。
9. **桌面版首次启动不读取 `.env`**：打包后的应用没有 `.env`，DeepSeek Key 需写入
   `%APPDATA%\kaogong-assistant\config.json` 的 `deepseekApiKey` 字段；未配置时全站按第 5 条降级运行。
