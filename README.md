# 秋米地图 v5.1

> 小邱和小米的专属地图 —— 一个可以多人一起标记、规划、分享的旅行地图。

**秋米地图**是一个以「地图空间」为单位的协作式地点管理应用：创建一张地图后，通过分享码让同伴加入，在同一个空间里按城市收集地点、给地点分类、规划出行路线，并把搜索到的 POI 直接落成标记。地图底图与地点搜索、路线规划由高德地图 JS API 提供，业务数据存放在 Cloudflare D1，由 Cloudflare Worker 提供 REST 接口，前端通过轮询变更日志保持多端一致，并支持离线操作队列与本地文件同步。

- 仓库：`https://github.com/9zqzh/qiumi-map-v5`
- 当前版本：`5.1.0`（见 [package.json](./package.json)）
- 线上站点与部署工作流：见 [DEPLOYMENT.md](./DEPLOYMENT.md)

---

## 1. 项目概览

### 1.1 核心概念

| 概念 | 说明 |
| --- | --- |
| 地图空间（map） | 数据隔离的顶层单位，创建时生成 8 位 `map_id`，所有业务数据都带 `map_id` |
| 城市（city） | 地图下的城市列表，记录中心经纬度、缩放级别、封面 emoji 与排序；新地图默认预置 6 个城市 |
| 标记（marker） | 地图上的地点，含坐标、分类、地址、备注、评分、标签与文字/图标样式；可拖动改坐标 |
| 分类（category） | 每个城市各自维护一套分类，带 emoji 与颜色；新地图为每个预置城市生成 8 个分类 |
| 路线（route） | 由 2–20 个途经点组成的规划结果，含出行方式、折线、距离与耗时 |
| 变更日志（changes） | 每次写操作追加一条记录，客户端按时间戳轮询拉取，是多端同步的核心 |
| 在线状态（presence） | 以昵称心跳上报，展示「谁在同一个地图空间里」 |

### 1.2 典型使用流程

1. 在首页创建一张地图，或用分享码 / `map_id` 加入已有地图。
2. 进入地图页，选择城市，用搜索栏查找地点（POI），把结果添加为标记。
3. 编辑标记的名称、分类、备注、评分、标签和显示样式，也可在地图上直接拖动。
4. 用侧边面板按分类筛选标记，在路线模式下选取途经点并规划驾车 / 步行 / 骑行 / 公交路线。
5. 通过数据面板导入导出，或生成分享码把整张地图交给同伴；协作状态栏显示当前在线成员。
6. 断网时操作进入离线队列，恢复后自动重放；也可通过本地文件同步机制读写数据。

### 1.3 主要能力

- 多地图空间隔离，8 位短 ID 便于分享
- 高德 POI 搜索、地点落点、路线规划与折线展示
- 标记的完整 CRUD、拖动改坐标、分类筛选、样式自定义
- 分类管理与删除后的标记兜底（归为未分类）
- 城市删除时保留其标记与路线（业务约定，见后文「删除语义」）
- 基于变更日志的轮询同步、在线成员心跳、变更日志定时清理
- 离线队列、本地存储、File System Access API 文件同步
- 全量导出 / 导入、Base64 分享码导入导出
- 桌面端与移动端分别适配的面板与交互

---

## 2. 技术栈

| 层次 | 技术 | 版本来源 |
| --- | --- | --- |
| 前端框架 | React 18 + TypeScript | [package.json](./package.json) |
| 构建工具 | Vite 6 + `@vitejs/plugin-react` | [vite.config.ts](./vite.config.ts) |
| 路由 | React Router 7 | [src/App.tsx](./src/App.tsx) |
| 状态管理 | Zustand 5 | [src/stores/](./src/stores) |
| 样式 | Tailwind CSS 3.4 + PostCSS + 自托管字体 | [tailwind.config.js](./tailwind.config.js)、[src/styles/](./src/styles) |
| 后端框架 | Hono 4 | [worker/src/index.ts](./worker/src/index.ts) |
| 运行时 / 数据库 | Cloudflare Workers + D1（SQLite） | [migrations/0001_init.sql](./migrations/0001_init.sql) |
| 地图服务 | 高德地图 JS API（搜索 / 路线 / 底图） | [src/lib/amap.ts](./src/lib/amap.ts) |
| 部署 | Cloudflare Pages（静态前端）+ Workers（API）+ Cron Triggers | [package.json](./package.json) |

前端产物是纯静态 SPA，`public/_redirects` 把所有路径回退到 `index.html`；`public/_headers` 为构建资源与字体设置长缓存、为 HTML 设置不缓存。

---

## 3. 仓库结构

```
qiumi-map-v5/
├── index.html                  # SPA 入口 HTML
├── vite.config.ts              # Vite 配置与本地 API 代理
├── tailwind.config.js          # 设计 token（配色 / 字体 / 动效）
├── postcss.config.js
├── tsconfig*.json              # app / node / worker 三套 TS 配置
├── package.json                # 依赖与全部 npm 脚本
├── migrations/
│   └── 0001_init.sql           # D1 初始化：7 张表 + 索引
├── public/
│   ├── _headers                # Pages 缓存头
│   ├── _redirects              # SPA 回退规则
│   ├── favicon.svg
│   └── fonts/                  # 自托管 Nunito 与站酷快乐体
├── src/
│   ├── main.tsx / App.tsx      # 应用入口与路由
│   ├── routes/                 # HomePage / MapPage / NotFoundPage
│   ├── components/
│   │   ├── city/               # 城市网格、卡片、添加弹窗
│   │   ├── map/                # 地图容器、搜索、侧栏、标记抽屉、数据面板、分类、路线
│   │   ├── route/              # 路线列表项
│   │   └── common/             # Modal、Toast、错误边界、协作栏、Logo
│   ├── hooks/                  # 高德地图 / 搜索 / 路线、同步、离线队列、文件同步、防抖
│   ├── stores/                 # Zustand：map / city / marker / route / collab
│   ├── lib/                    # API 客户端、同步、离线、ID、高德加载器
│   ├── types/                  # 领域类型与高德类型声明
│   └── styles/                 # globals.css / animations.css / fonts.css
├── worker/
│   └── src/
│       ├── index.ts            # Hono 入口、CORS、错误处理、Cron
│       ├── preset.ts           # 预置城市与分类
│       ├── routes/             # maps / cities / markers / categories / routes / sync
│       └── utils/              # D1 工具、响应封装、变更日志、ID 生成
└── DEPLOYMENT.md               # 修改与部署工作流指南
```

> `.env.local`、`wrangler.toml`、`dist/`、`.wrangler/`、`node_modules/` 均被 [.gitignore](./.gitignore) 排除，不会出现在版本库中。

---

## 4. 快速开始

### 4.1 前置条件

- Node.js 与 npm（建议使用 LTS 版本）
- Cloudflare 账号，以及可用的 D1 数据库与 Wrangler CLI（项目通过 `wrangler` 脚本调用）
- 高德开放平台账号：一个用于前端 JS API 的 Key 与安全密钥，一个用于 Worker 端的 Key 与安全密钥

### 4.2 首次配置

```bash
git clone https://github.com/9zqzh/qiumi-map-v5.git
cd qiumi-map-v5
npm install
```

接着需要在本地创建**两份不入库的配置文件**：

1. `.env.local`：填入 `VITE_API_BASE`、`VITE_AMAP_KEY`、`VITE_AMAP_SECURITY_CODE`。
2. `wrangler.toml`：配置 D1 数据库绑定（`DB`，数据库名 `qiumi-map`）、`[vars]` 中的 Worker 端变量，以及 Cron Triggers。仓库不提供该文件模板，需按 Wrangler 配置格式自行创建。

> 这两份文件都含密钥且已被忽略，克隆仓库后不会自动存在；缺少它们时前端地图无法加载、Worker 无法访问 D1。修改 `.env.local` 后需要重新执行 `npm run build` 才会生效。

初始化本地数据库（Wrangler 提供的本地 D1 / SQLite 实例，与远端完全隔离）：

```bash
npm run db:migrate:local
```

### 4.3 启动开发环境

需要同时开两个终端：

```bash
# 终端 1：前端开发服务器（http://localhost:5173）
npm run dev

# 终端 2：Worker 本地开发服务器（http://localhost:8787）
npm run dev:worker
```

前端的 `/api` 请求由 [vite.config.ts](./vite.config.ts) 代理到本地 Worker；生产环境前后端同域，`VITE_API_BASE` 使用 `/api`。

### 4.4 构建

```bash
npm run build      # tsc -b 类型检查 + vite build，产物在 dist/
npm run preview    # 本地预览构建产物
```

---

## 5. 配置与环境变量

只列变量名与用途，**任何密钥值都不应写入仓库或文档**：

| 变量 | 所在文件 | 用途 |
| --- | --- | --- |
| `VITE_API_BASE` | `.env.local` | 前端 API 基础路径，本地/生产通常为 `/api` |
| `VITE_AMAP_KEY` | `.env.local` | 高德 JS API Key（前端） |
| `VITE_AMAP_SECURITY_CODE` | `.env.local` | 高德安全密钥（前端） |
| `AMAP_KEY` | `wrangler.toml` `[vars]` | 高德 Key（Worker 端） |
| `AMAP_SECURITY_CODE` | `wrangler.toml` `[vars]` | 安全密钥（Worker 端） |
| `DB` | `wrangler.toml` | D1 数据库绑定，入口类型见 [worker/src/index.ts](./worker/src/index.ts) |

注意事项：

- 带 `VITE_` 前缀的变量会被打进前端构建产物，属于公开信息，只应放允许公开的浏览器端 Key；不要把服务端密钥放进前端变量。
- Worker 端密钥建议改用 `wrangler secret` 管理，而不是明文写在配置文件里。
- 仓库公开前应检查历史提交中是否曾包含密钥配置文件，如有则轮换相应密钥。

---

## 6. npm 脚本

| 脚本 | 命令 | 说明 |
| --- | --- | --- |
| `dev` | `vite` | 启动前端开发服务器 |
| `dev:worker` | `wrangler dev` | 启动 Worker 本地开发服务器 |
| `build` | `tsc -b && vite build` | 类型检查 + 构建静态产物到 `dist/` |
| `preview` | `vite preview` | 预览构建产物 |
| `deploy:pages` | `npm run build && wrangler pages deploy dist --project-name=qiumi-map` | 构建并部署前端到 Cloudflare Pages |
| `deploy:worker` | `wrangler deploy` | 部署 Worker |
| `db:migrate:local` | `wrangler d1 execute qiumi-map --local --file=migrations/0001_init.sql` | 在本地 D1 执行初始化迁移 |
| `db:migrate:remote` | `wrangler d1 execute qiumi-map --remote --file=migrations/0001_init.sql` | 在远端 D1 执行初始化迁移 |

新增表结构时按 `migrations/0002_xxx.sql` 递增创建迁移文件，并分别在 `--local` 与 `--remote` 执行；完整部署顺序与排障命令见 [DEPLOYMENT.md](./DEPLOYMENT.md)。

---

## 7. 相关文档

- [DEPLOYMENT.md](./DEPLOYMENT.md)：本地开发环境、常见修改场景、Git 工作流、部署更新与排障命令。
- 本文后续章节：功能说明与系统架构、REST API 与数据模型、部署运维与常见问题。
