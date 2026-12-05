# 秋米地图 v5.1

> 小邱和小米的专属地图 —— 一个可以多人一起标记、规划、分享的旅行地图。

**秋米地图**是一张供两个人共用的专属地图：打开首页点一下即可进入，不需要输入地图 ID。两人在同一张地图里按城市收集地点、给地点分类、规划出行路线，并把搜索到的 POI 直接落成标记。地图底图与地点搜索、路线规划由高德地图 JS API 提供，业务数据存放在 Cloudflare D1，由 Cloudflare Worker 提供 REST 接口，前端通过轮询变更日志保持多端一致，并支持离线操作队列与本地文件同步。

- 仓库：`https://github.com/9zqzh/qiumi-map-v5`
- 当前版本：`5.1.0`（见 [package.json](./package.json)）
- 线上站点与部署工作流：见 [DEPLOYMENT.md](./DEPLOYMENT.md)

## 目录

1. [项目概览](#1-项目概览)
2. [技术栈](#2-技术栈)
3. [仓库结构](#3-仓库结构)
4. [快速开始](#4-快速开始)
5. [配置与环境变量](#5-配置与环境变量)
6. [npm 脚本](#6-npm-脚本)
7. [功能说明](#7-功能说明)
8. [系统架构](#8-系统架构)
9. [REST API 参考](#9-rest-api-参考)
10. [数据模型](#10-数据模型)
11. [部署与运维](#11-部署与运维)
12. [安全边界与设计取舍](#12-安全边界与设计取舍)
13. [常见问题](#13-常见问题)
14. [版本与维护](#14-版本与维护)
15. [相关文档](#15-相关文档)
16. [更新部署 SOP](#16-更新部署-sop)

---

## 1. 项目概览

### 1.1 核心概念

| 概念 | 说明 |
| --- | --- |
| 专属地图（map） | 全站只有一张，ID 由 [src/lib/config.ts](./src/lib/config.ts) 的 `DEFAULT_MAP_ID` 常量固定；所有业务数据仍带 `map_id` 列 |
| 城市（city） | 地图下的城市列表，记录中心经纬度、缩放级别、封面 emoji 与排序；新地图默认预置 6 个城市 |
| 标记（marker） | 地图上的地点，含坐标、分类、地址、备注、评分、标签与文字/图标样式；可拖动改坐标 |
| 分类（category） | 每个城市各自维护一套分类，带 emoji 与颜色；新地图为每个预置城市生成 8 个分类 |
| 路线（route） | 由 2–20 个途经点组成的规划结果，含出行方式、折线、距离与耗时 |
| 变更日志（changes） | 每次写操作追加一条记录，客户端按时间戳轮询拉取，是多端同步的核心 |
| 在线状态（presence） | 以昵称心跳上报，展示「谁在这张地图上」 |

### 1.2 典型使用流程

1. 打开首页，点击「进入我们的地图」即可；不需要输入地图 ID。分享码仍可在数据面板用于导入他人导出的地图内容（见「数据管理」）。
2. 进入地图页，选择城市，用搜索栏查找地点（POI），把结果添加为标记。
3. 编辑标记的名称、分类、备注、评分、标签和显示样式，也可在地图上直接拖动。
4. 用侧边面板按分类筛选标记，在路线模式下选取途经点并规划驾车 / 步行 / 骑行 / 公交路线。
5. 通过数据面板导入导出，或生成分享码把整张地图交给同伴；协作状态栏显示当前在线成员。
6. 断网时操作进入离线队列，恢复后自动重放；也可通过本地文件同步机制读写数据。

### 1.3 主要能力

- 单地图模式：固定 ID 由代码常量维护，首页一键进入；后端幂等保证这张地图存在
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
│   │   └── config.ts           # 专属地图 ID 常量 DEFAULT_MAP_ID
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
- 高德开放平台账号：JS API Key 与安全密钥（前端使用；Worker 端凭据的变量名见第 5 节）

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

## 7. 功能说明

### 7.1 页面与路由

应用使用 `HashRouter`，页面经 `lazy` + `Suspense` 懒加载，外层包 `ErrorBoundary` 与全局 `ToastContainer`（[src/App.tsx](./src/App.tsx)）。入口按序引入 `globals.css`、`animations.css`、`fonts.css`（[src/main.tsx](./src/main.tsx)）。`index.html` 声明 `lang="zh-CN"`、`theme-color="#FEFAF6"` 并禁用页面缩放。

| 路由 | 页面 | 职责 |
| --- | --- | --- |
| `/` | [HomePage.tsx](./src/routes/HomePage.tsx) | 欢迎页，只有一个「✦ 进入我们的地图」按钮，点击跳转 `/map`；不再有创建地图或输入 ID 的入口 |
| `/map` | [MapPage.tsx](./src/routes/MapPage.tsx) | 核心编辑页：使用 `DEFAULT_MAP_ID` 常量，挂载时 `loadMap(mapId)` 拉全量数据、卸载时 `reset`；含加载/错误全屏态 |
| `/m/:mapId` | — | 兼容旧链接，统一用 `Navigate` 重定向到 `/map`，任何 ID 都归一到专属地图 |
| `*` | [NotFoundPage.tsx](./src/routes/NotFoundPage.tsx) | 404 提示与返回首页 |

地图页布局自上而下为：顶部工具栏（返回首页、地图名）→ 城市胶囊栏 → 主工作区（侧边面板 + 地图 + 浮动控件）→ 底部协作栏。顶部不再展示地图 ID，没有城市时主工作区显示城市网格空态。

### 7.2 城市管理

- **添加**：`AddCityModal` 通过高德 `DistrictSearch` 做行政区划搜索，输入至少 2 字、300ms 防抖，可选 12 个封面 emoji，缩放级别 8–18 滑块；提交后写入城市列表。
- **浏览与切换**：`CityGrid` / `CityCard` 展示城市卡片，列数随屏幕从 3 列递增到 6 列；顶部胶囊栏切换当前城市。
- **删除**：桌面端悬停显示叉号、移动端长按 500ms 触发；城市卡片另有删除确认层与鼠标长按 600ms 备用路径。界面明确提示「标记和路线将保留」。

### 7.3 标记与分类

- **新建**：点击地图生成带 `temp_` 前缀的临时标记并弹出抽屉，保存落库后用 `replaceTempId` 替换为真实 ID，避免乐观更新与轮询结果重复。
- **编辑字段**：名称、分类、地址、备注、6 种图标、12 种预设文字色、字号 10–24、加粗、描边 0–5、评分 1–5、标签（逗号分隔）、只读坐标（[MarkerDrawer.tsx](./src/components/map/MarkerDrawer.tsx)）。
- **拖拽**：`dragend` 更新坐标；移动端需长按 500ms 才启用拖拽，避免与地图平移冲突。
- **渲染**：`useAMap.ts` 的 `buildMarkerContent` 生成自定义 HTML（分类 emoji、圆点色、文字描边、名称超 8 字截断），用 `markersMapRef` 增量增/删/更新，`extData` 存 markerId 防闭包过期；选中标记脉冲高亮；`DistrictSearch` 绘制城市虚线边界（10 秒超时 + 1 次重试）。
- **分类**：`CategoryModal` 提供 24 个 emoji、12 色预设的增删改，`SidePanel` 用胶囊做分类筛选。

### 7.4 POI 搜索

`SearchBar` 为浮动搜索框：300ms 防抖、处理中文输入法 `composition`、Enter 直接搜索、Escape 清空、失焦 200ms 收起、「来自高德」标签 3 秒淡出，宽度在桌面/移动端为 160px / 260px。`SearchResultList` 最多展示 10 条并支持悬停高亮。选中结果后通过 Portal 向高德 `InfoWindow` 注入「✦ 添加为标记」按钮，点击时预填名称与地址。

### 7.5 路线规划

`RouteModeButton` 切换路线模式；在该模式下点击地图、点击已有标记或点击侧栏「+」都能加入途经点。`RoutePanel` 负责起终点序号、点击飞至、拖拽排序、删除、选择出行方式（driving / walking / riding / transit）、计算路线与命名保存；`RouteInfoBar` 展示距离与耗时。已保存路线由 `MapView` 用 6 色调色板同时渲染，悬停显示 `InfoWindow`。规划失败或无可用路径时降级为途经点直线连线。服务端约束：名称不超过 50 字符、途经点 2–20 个且经纬度需合法。

### 7.6 数据管理

`DataPanel` 提供四类操作：导出为固定文件名 `qiumi-map.json`、导入 JSON、生成分享码并复制（`navigator.clipboard`，失败时降级 `execCommand`）、从分享码导入，以及绑定本地同步文件。导出内容包含 `version: '5.1'` 与 cities / categories / markers / routes 四类数组，不含内部 ID 与时间戳；分享码是同类数据的 Base64 编码，编码时做了中文兼容处理。

### 7.7 协作状态

底部 `CollaborationBar` 显示同步状态（🟢 已同步 / 🟡 同步中 / 🔴 离线 / ⚠️ 错误）、在线人数与其他在线用户的闪烁圆点；昵称可点击修改并存入 `localStorage['qiumi_nickname']`。

### 7.8 桌面端与移动端差异

| 位置 | 桌面端 | 移动端 |
| --- | --- | --- |
| 侧边面板 | 左侧固定 320px | 底部抽屉，下滑超过 60px 收起，带拖拽手柄与安全区适配 |
| 标记抽屉 | 右侧 420px，滑入动画 | 底部全宽，上滑动画 + 遮罩 + 下滑关闭 |
| 城市删除 | 悬停叉号 | 长按 500ms（卡片另有 600ms 鼠标长按备用） |
| 搜索框 | 260px | 160px |
| 通用 | — | `h-dvh`、iOS 动量滚动、安全区、毛玻璃、细滚动条、点击高亮消除 |

### 7.9 删除语义

这是本项目最容易被误解的一组约定：

- **删除城市**：只删 `cities` 表中的记录，标记、分类、路线全部保留；变更日志中的 `cascade` 三个 ID 数组均为空，客户端不做级联删除。重新添加同名城市即可重新看到原有数据。
- **删除分类**：用 `DB.batch` 原子地删除分类，并把该分类下的标记重置为 `uncategorized`。
- **删除标记 / 路线**：物理删除。
- 数据表中没有 `deleted_at` 之类的软删除字段。

---

## 8. 系统架构

### 8.1 分层

```
浏览器（React SPA，HashRouter）
├── routes/ + components/          页面与 UI 组件
├── stores/（Zustand）             客户端状态
├── hooks/ + lib/                 高德地图、轮询同步、离线队列、文件同步
└── lib/api.ts                    fetch 封装，统一 /api 前缀
        │  开发：Vite 代理 → localhost:8787
        │  生产：前后端同域
        ▼
Cloudflare Worker（Hono）
├── routes/                       maps / cities / markers / categories / routes / sync
├── utils/                        D1 工具、响应封装、logChange、ID 生成
└── scheduled()                   Cron 清理过期在线状态与变更日志
        ▼
Cloudflare D1（SQLite，7 张表）

浏览器 ──直连──► 高德地图 JS API（底图 / POI / 路线）
```

前端产物为纯静态 SPA：`public/_redirects` 把任意路径回退到 `index.html`，`public/_headers` 为 `/assets/*` 与 `/fonts/*` 设置长缓存、为 HTML 设置不缓存。Vite 构建把 react / react-dom / react-router-dom / zustand 拆到 `vendor` chunk，`@` 别名指向 `src`。

### 8.2 状态管理

| Store | 管理内容 |
| --- | --- |
| [useMapStore](./src/stores/useMapStore.ts) | 服务端真源：`mapId`、`mapInfo`、cities / categories / markers / routes、`serverTime`、loading / error；`loadMap` 先调 `MapApi.ensure` 幂等确保地图存在，再调 `MapApi.getFull`，另有 `applyUpdate`、`setFullData`、`reset` |
| [useCityStore](./src/stores/useCityStore.ts) | `cities`、`currentCity` 与增删选改 |
| [useMarkerStore](./src/stores/useMarkerStore.ts) | `markers`、`categories`、`selectedMarker`、`categoryFilter`；标记 CRUD、`replaceTempId`、分类 CRUD 与筛选 |
| [useRouteStore](./src/stores/useRouteStore.ts) | 已保存 `routes` 与编辑态 `routeMode`、`routeWaypoints`、`travelMode`、`routeResult`、`isPlanning`；切换模式时清空编辑态 |
| [useCollabStore](./src/stores/useCollabStore.ts) | `onlineUsers`、`syncStatus`、`pendingChanges`、`lastSyncTime`、`conflictMarkerId` |

`MapPage` 用多个 `useEffect` 把 `useMapStore` 的数据单向同步到其余 store。

### 8.3 一次写操作的数据流

1. 组件调用 store action 做乐观更新（新建标记先用 `temp_` 临时 ID）。
2. [src/lib/api.ts](./src/lib/api.ts) 中的 Typed API 发出 `fetch` 请求，统一解析 `{ code, data, message }`，非 2xx 时抛出带服务端 `message` 的错误。
3. Worker 写入 D1 后由 `logChange` 追加一条 `changes` 记录（entity / entity_id / action / data / timestamp）。
4. 所有在线客户端轮询 `GET /changes`，`SyncClient.applyChange` 按 `entity:action` 组合把变更应用到对应 store（如 `marker:move` 更新坐标、`category:delete` 把标记归为未分类、`city:delete` 只移除城市）。
5. 若某客户端正在编辑被他人改动的标记，`setConflictMarkerId` 触发界面提示刷新。

服务端不做版本仲裁，客户端按变更到达顺序覆盖（后写生效）；数据表中没有版本号列。

### 8.4 轮询同步参数

| 参数 | 值 | 说明 |
| --- | --- | --- |
| 常规轮询间隔 | 5 秒 | `SyncClient` 的 `POLL_INTERVAL` |
| 页面不可见时 | 30 秒 | `visibilitychange` 降频；恢复可见时立即轮询并回到 5 秒 |
| 心跳间隔 | 60 秒 | `POST /heartbeat` 上报昵称与当前城市 |
| 网络错误重试 | 10 秒 | 轮询异常后置为 `error` 状态并定时重试 |
| 单次拉取条数 | 100（服务端上限 200） | 返回 `has_more` 供丢包补偿 |
| 在线判定 | 近 2 分钟 | `presence.last_active`，由 Cron 清理 |
| 变更日志保留 | 7 天 | Cron 清理过期 `changes` |

`start(initialServerTime)` 以 `/full` 返回的 `server_time` 初始化游标；`has_more` 时用**本批最后一条变更的 timestamp** 而非 `server_time` 作为下一次游标，避免跳过两批之间的变更；`navigator.onLine` 为 false 时停止轮询并置为离线；心跳失败静默忽略，由下一次轮询/心跳恢复。

> 变更日志只保留 7 天，长时间离线的客户端应通过 `GET /full` 或 `GET /export` 做全量兜底。

### 8.5 离线队列

- `navigator.onLine` 为 false 时，写操作进入 [src/lib/offline.ts](./src/lib/offline.ts) 的队列，同时更新 `pendingChanges`。
- 存储优先用 IndexedDB（库 `qiumi-offline`、store `operations`、`timestamp` 索引）；不可用时降级到 `localStorage['qiumi_offline_queue']`。
- 队列项含 `id`（`genTempId`）、`type`、`entity`、`data`（mapId / entityId / body）与 `timestamp`。
- [useOfflineQueue](./src/hooks/useOfflineQueue.ts) 在 `online` 事件（延迟 1 秒）或页面加载且队列非空时触发重放：按时间戳排序，逐条映射到对应 API，成功一条删一条；**单条失败即停止重放**、保留剩余操作并把状态置为 `error`。
- 有成功重放后触发 `onReplayComplete`，执行一次全量同步确保一致。

### 8.6 本地文件同步

[useSyncFile](./src/hooks/useSyncFile.ts) 用 File System Access API 的 `showSaveFilePicker` 绑定一个 JSON 文件（渐进增强，主要支持 Chrome / Edge 桌面端）：绑定后立即写入当前数据，之后订阅 `useMapStore`，仅当 cities / categories / markers / routes 数组变化时以 2 秒防抖自动写入。句柄失效（文件被删除或移动）时自动解绑并提示重新绑定。不支持该 API 的浏览器（Safari、移动端）降级为普通文件下载 / 上传。

### 8.7 高德地图集成要点

- [src/lib/amap.ts](./src/lib/amap.ts) 动态注入 JS API script，`VITE_AMAP_KEY` 拼入 URL，`VITE_AMAP_SECURITY_CODE` 写入 `window._AMapSecurityConfig`。
- [useAMap.ts](./src/hooks/useAMap.ts)：地图实例生命周期、自定义标记 HTML、增量更新、点击与拖拽回调、城市虚线边界、选中脉冲、`flyTo` 定位。
- [useAMapSearch.ts](./src/hooks/useAMapSearch.ts)：POI 搜索与输入体验（防抖、输入法组合）。
- [useAMapRoute.ts](./src/hooks/useAMapRoute.ts)：`Driving` / `Walking` / `Riding` / `Transfer`（公交需 city），取首条方案并合并各段路径，渲染带方向箭头的 `AMap.Polyline`、起绿 / 终红 / 途经橙标记、悬停 `InfoWindow` 与 `setFitView`；失败或无路径时降级为直线连线。

> 高德 JS API 由浏览器直连，前端 Key 会随构建产物公开，只应配置允许公开的浏览器端 Key。

### 8.8 视觉设计体系

- **配色**（[tailwind.config.js](./tailwind.config.js) 与 [globals.css](./src/styles/globals.css) 双份一致）：主色赤陶土 `#D4784C` / 浅 `#F0C4A8` / 深 `#A85A32`；背景奶油暖白 `#FEFAF6` / 卡片 `#FFFFFF` / 地图 `#F5F0E8`；文字 `#2C2416` / `#7A6E5E` / `#B8A99A`；功能色 success `#6B9E5A`、warning `#E8A838`、error `#D45252`、info `#5A8EBE`；另有 clay / sage / blush / sky / wheat / ember / moss 装饰色，并以 `--color-*` CSS 变量暴露。
- **字体**：`display: ZCOOL KuaiLe`（标题、按钮）、`body: Nunito`、`mono: JetBrains Mono`。`public/fonts/` 自托管 woff2：Nunito 300/400/600/700/800 五个字重，站酷快乐体拉丁子集（带 `unicode-range`）与中文简体子集，均 `font-display: swap`。`JetBrains Mono` 在 Tailwind 中声明，但 `fonts.css` 没有对应 `@font-face`。
- **形状与动效**：圆角 8 / 14 / 24 / 9999px；阴影 `card` / `float` / `deep`；间距 4 / 8 / 16 / 24 / 32px；时长 150 / 250 / 400ms。Tailwind 定义 `wobble-in`、`float-up`、`gentle-pulse`、`slide-up`、`slide-right`、`cat-wink` 六组动画；[animations.css](./src/styles/animations.css) 另有标记文字八向描边、在线灯 `blink`、按钮悬停位移与标记出现/脉冲动画。
- **移动端**：`h-dvh`、`-webkit-tap-highlight-color: transparent`、`.momentum-scroll`、`.safe-area-bottom`、`.glass` / `.glass-card` 毛玻璃、`.custom-scrollbar`、`.empty-state` 等工具类集中在 `globals.css`。

---

## 9. REST API 参考

### 9.1 通用约定

- 所有接口以 `/api` 为前缀，由 [worker/src/index.ts](./worker/src/index.ts) 用 Hono 挂载 6 组路由。
- 统一响应体 `{ code, data, message }`，业务成功为 `code: 0`；创建成功返回 HTTP 201，参数/冲突返回 409，资源不存在返回 404。
- 全局中间件：`logger()` 与 CORS（回显请求 `Origin`，允许 `GET / POST / PATCH / DELETE / OPTIONS`，允许请求头 `Content-Type`）。
- 未捕获异常由 `onError` 统一返回 500 与「服务器内部错误」；未匹配路由由 `notFound` 返回 404 与「接口不存在」。
- 时间戳统一使用 `new Date().toISOString()`（客户端同步）或 SQLite `datetime('now')`（写库）；多数写操作都会通过 `logChange` 追加一条 `changes` 记录。

### 9.2 地图空间 `/api/maps`

| 方法 | 路径 | 主要参数 | 行为 |
| --- | --- | --- | --- |
| `POST` | `/api/maps/:mapId/ensure` | — | **幂等**：地图已存在直接返回 `{ map_id, created: false }`；不存在则以固定 ID 建图、初始化 6 城市与 48 条分类、写 `map/create` 日志并返回 `created: true`。前端每次加载地图前都会调用 |
| `GET` | `/api/maps/:mapId/full` | — | 并行查询并返回 `{ map, cities, categories, markers, routes, server_time }`；标记行在此解析为前端结构。空间不存在返回 404 |
| `PATCH` | `/api/maps/:mapId` | `name`、`description`、`settings` | `settings` 与现有值合并后写回，更新 `updated_at`，写 `map/update` 日志 |
| `POST` | `/api/maps` | `name`（必填）、`description` | 生成 8 位 base62 `map_id` 并初始化预设数据；接口仍保留，但单地图模式下前端不再调用 |

### 9.3 城市 `/api/maps/:mapId/cities`

| 方法 | 路径 | 主要参数 | 行为 |
| --- | --- | --- | --- |
| `POST` | `/cities` | `name`、`lat`、`lng`（必填）；`zoom`（默认 11）、`cover_emoji`、`created_by` | 校验地图存在与城市唯一（同名 409），`sort_order = MAX + 1`，写 `city/create` 日志 |
| `PATCH` | `/cities/:cityName` | `zoom`、`cover_emoji`、`lat`、`lng`、`sort_order` | 更新 `updated_at`，写 `city/update` 日志 |
| `DELETE` | `/cities/:cityName` | — | **只删城市记录**，保留标记 / 分类 / 路线；日志中的 `cascade` 三个 ID 数组为空 |

### 9.4 标记 `/api/maps/:mapId/markers`

| 方法 | 路径 | 主要参数 | 行为 |
| --- | --- | --- | --- |
| `POST` | `/markers` | `city`、`name`、`lat`、`lng`（必填）；`category`（默认 `uncategorized`）、`address`、`notes`、`rating`、`tags`、`style.*`、`created_by` | 样式字段拆平为列，`created_by` / `updated_by` 同值，写 `marker/create` 日志 |
| `PATCH` | `/markers/:markerId` | `name`、`category`、`address`、`notes`、`lat`、`lng`、`rating`、`tags`、`style.*` 的部分组合 | 强制写入 `updated_by` 与 `updated_at`，写 `marker/update` 日志 |
| `PATCH` | `/markers/:markerId/move` | `lat`、`lng`、`updated_by` | 仅更新坐标，写 `marker/move` 日志 |
| `DELETE` | `/markers/:markerId` | — | 物理删除，写 `marker/delete` 日志 |

### 9.5 分类 `/api/maps/:mapId/categories`

| 方法 | 路径 | 主要参数 | 行为 |
| --- | --- | --- | --- |
| `POST` | `/categories` | `city`、`name`（必填）；`emoji`（默认 📍）、`color`（默认 `#B8A99A`） | 查重 409，`sort_order = MAX + 1`，写 `category/create` 日志 |
| `PATCH` | `/categories/:categoryId` | `name`、`emoji`、`color`、`sort_order` | 该表无 `updated_at` 字段，写 `category/update` 日志 |
| `DELETE` | `/categories/:categoryId` | — | 用 `DB.batch` 原子删除分类并把其下标记重置为 `uncategorized`，写 `category/delete` 日志 |

### 9.6 路线 `/api/maps/:mapId/routes`

| 方法 | 路径 | 主要参数 | 行为 |
| --- | --- | --- | --- |
| `POST` | `/routes` | `city`、`name`（≤ 50 字符）、`travel_mode`（`driving` / `walking` / `riding` / `transit`）、`waypoints`（2–20 个且经纬度合法）、`polyline`、`distance`、`duration`、`created_by` | 用 `last_insert_rowid()` 取回新行，写 `route/create` 日志 |
| `PATCH` | `/routes/:routeId` | 同上可改字段 | 同名校验、更新 `updated_at`，写 `route/update` 日志 |
| `DELETE` | `/routes/:routeId` | 请求体 `updated_by` | 物理删除，写 `route/delete` 日志 |

### 9.7 同步 `/api/maps/:mapId`

| 方法 | 路径 | 主要参数 | 返回 / 行为 |
| --- | --- | --- | --- |
| `GET` | `/changes` | `since`（默认 1970 年起）、`limit`（默认 100，上限 200） | 按 `timestamp ASC` 返回 `{ changes, server_time, online_users, has_more }`；`has_more = changes.length === limit`，供客户端丢包补偿 |
| `POST` | `/heartbeat` | `nickname`（必填）、`city` | 以 `UNIQUE(map_id, nickname)` 做 upsert 更新 `city` / `last_active`；返回 `{ server_time }` |
| `GET` | `/export` | — | `{ version: '5.1', map_id, exported_at, cities, categories, markers, routes }`，不含内部 ID 与时间戳 |
| `POST` | `/import` | 四类数组 | 城市用 `INSERT OR IGNORE` 规避同名唯一约束，其余直接 `INSERT`；`DB.batch` 批量写入后回查新行生成 `create` 日志（`created_by = 'import'`）；返回各类 `imported` 计数 |
| `GET` | `/share-code` | — | 返回 `{ code }`：`version` + 四类数据的 JSON 经中文兼容处理后 Base64 编码 |
| `POST` | `/import-code` | `code` | 解码后复用与 `/import` 相同的批量插入与日志逻辑（`created_by = 'import-code'`）；返回 `imported` 计数 |

### 9.8 变更日志与定时任务

`changes` 记录的 `entity:action` 组合由客户端 `SyncClient.applyChange` 消费，包括 `marker` 的 `create / update / move / delete`、`category` 与 `route` 的 `create / update / delete`、`city` 的 `create / update / delete`，以及 `map` 的 `create / update`。

Worker 的 `scheduled()` 定时清理：删除 `presence` 中超过 2 分钟未活动的记录、删除 `changes` 中超过 7 天的记录。源码注释标注为「每分钟执行一次」，具体 Cron 表达式由不入库的 `wrangler.toml` 配置。

---

## 10. 数据模型

完整 DDL 见 [migrations/0001_init.sql](./migrations/0001_init.sql)。数据库为 Cloudflare D1（SQLite），共 7 张表，均以 `id INTEGER PRIMARY KEY AUTOINCREMENT` 作为物理主键，业务 ID 由代码生成（`map_id` 为 8 位 base62 字符串）。时间字段为 `TEXT`，默认 `datetime('now')`。

### 10.1 `maps` — 地图空间

| 字段 | 类型 / 默认 | 说明 |
| --- | --- | --- |
| `map_id` | `TEXT NOT NULL UNIQUE` | 对外分享用 ID |
| `name` | `TEXT NOT NULL` | 地图名 |
| `description` | `TEXT DEFAULT ''` | 描述 |
| `settings` | `TEXT DEFAULT '{}'` | JSON 字符串，`PATCH` 时与现有值合并 |
| `created_at` / `updated_at` | `TEXT NOT NULL DEFAULT (datetime('now'))` | 时间戳 |

索引：`idx_maps_map_id`。

### 10.2 `cities` — 城市

| 字段 | 类型 / 默认 | 说明 |
| --- | --- | --- |
| `map_id` / `name` | `TEXT NOT NULL` | 联合唯一 `UNIQUE(map_id, name)` |
| `lat` / `lng` | `REAL NOT NULL` | 中心坐标 |
| `zoom` | `INTEGER DEFAULT 11` | 缩放级别 |
| `cover_emoji` | `TEXT DEFAULT ''` | 封面 emoji |
| `sort_order` | `INTEGER DEFAULT 0` | 排序 |
| `created_at` / `updated_at` | `TEXT NOT NULL` | 时间戳 |

索引：`idx_cities_map_id`、`UNIQUE idx_cities_map_name`。

### 10.3 `markers` — 标记

| 字段 | 类型 / 默认 | 说明 |
| --- | --- | --- |
| `map_id` / `city` / `name` | `TEXT NOT NULL` | 归属与名称 |
| `lat` / `lng` | `REAL NOT NULL` | 坐标 |
| `category` | `TEXT DEFAULT 'uncategorized'` | 分类 ID |
| `address` / `notes` | `TEXT DEFAULT ''` | 地址与备注 |
| `text_color` | `TEXT DEFAULT '#2C2416'` | 文字色 |
| `font_size` | `INTEGER DEFAULT 14` | 字号 |
| `font_bold` | `INTEGER DEFAULT 0` | 是否加粗 |
| `stroke_width` | `INTEGER DEFAULT 2` | 描边宽度 |
| `icon_type` | `TEXT DEFAULT 'pin'` | 图标类型 |
| `rating` | `INTEGER DEFAULT 0` | 评分 |
| `tags` | `TEXT DEFAULT '[]'` | JSON 数组字符串 |
| `created_by` / `updated_by` | `TEXT DEFAULT ''` | 操作者昵称 |
| `created_at` / `updated_at` | `TEXT NOT NULL` | 时间戳 |

索引：`idx_markers_map_id`、`idx_markers_map_city`、`idx_markers_lat_lng`。

### 10.4 `categories` — 分类

| 字段 | 类型 / 默认 | 说明 |
| --- | --- | --- |
| `map_id` / `city` / `name` | `TEXT NOT NULL` | 分类按城市隔离 |
| `emoji` | `TEXT DEFAULT '📍'` | 图标 |
| `color` | `TEXT DEFAULT '#B8A99A'` | 颜色 |
| `sort_order` | `INTEGER DEFAULT 0` | 排序 |
| `created_at` | `TEXT NOT NULL` | 该表**没有** `updated_at` |

索引：`idx_categories_map_id`、`idx_categories_map_city`。

### 10.5 `routes` — 路线

| 字段 | 类型 / 默认 | 说明 |
| --- | --- | --- |
| `map_id` / `city` / `name` | `TEXT NOT NULL` | 归属与名称 |
| `travel_mode` | `TEXT DEFAULT 'driving'` | 出行方式 |
| `waypoints` | `TEXT DEFAULT '[]'` | 途经点 JSON |
| `polyline` | `TEXT DEFAULT ''` | 路线折线 |
| `distance` / `duration` | `INTEGER DEFAULT 0` | 距离与耗时 |
| `created_by` | `TEXT DEFAULT ''` | 创建者 |
| `created_at` / `updated_at` | `TEXT NOT NULL` | 时间戳 |

索引：`idx_routes_map_id`、`idx_routes_map_city`。

### 10.6 `presence` — 在线状态

| 字段 | 类型 / 默认 | 说明 |
| --- | --- | --- |
| `map_id` / `nickname` | `TEXT NOT NULL` | 联合唯一 `UNIQUE(map_id, nickname)` |
| `city` | `TEXT DEFAULT ''` | 当前所在城市 |
| `last_active` / `created_at` | `TEXT NOT NULL` | 心跳时间 |

索引：`idx_presence_map_id`、`idx_presence_last_active`。

### 10.7 `changes` — 变更日志

| 字段 | 类型 / 默认 | 说明 |
| --- | --- | --- |
| `map_id` / `entity` / `entity_id` / `action` | `TEXT NOT NULL` | 归属空间、实体类型、实体 ID、动作 |
| `data` | `TEXT DEFAULT '{}'` | 变更载荷 JSON |
| `timestamp` | `TEXT NOT NULL` | 轮询游标 |
| `created_by` | `TEXT DEFAULT ''` | 操作者或 `import` / `import-code` |

索引：`idx_changes_map_id`、`idx_changes_map_ts`（支撑按时间排序的轮询查询）。

### 10.8 设计与预设数据

- 表之间**没有外键约束**，隔离靠 `map_id` 列与复合索引；唯一性靠 `UNIQUE(map_id, name)`（城市）与 `UNIQUE(map_id, nickname)`（在线状态）。
- **没有软删除、没有版本号列**；删除是物理 `DELETE`，删除城市保留关联数据属于业务约定。
- 同步版本以 `changes.timestamp` + 客户端 `since` 游标表达，服务端不做冲突合并。
- `initPresetData`（[worker/src/preset.ts](./worker/src/preset.ts)）在**创建地图时**写入 6 个预置城市（北京、上海、广州、深圳、成都、杭州，均为 zoom 11 并带 emoji）与 8 个分类（美食、景点、住宿、购物、交通、活动体验、夜生活、其他），且**为每个城市各写一份 8 个分类**（共 48 条）。预设插入不单独写变更日志，只有整体的 `map/create`。
- 表结构变更请新增 `migrations/0002_xxx.sql` 之类的递增迁移，并分别用 `db:migrate:local` 与 `db:migrate:remote` 应用。

---

## 11. 部署与运维

> 完整的「本地验证 → 提交备份 → 部署上线 → 线上验证 → 回滚」流程见 [16. 更新部署 SOP](#16-更新部署-sop)；本节只列部署目标与排障命令。

### 11.1 三个部署目标

| 目标 | 内容 | 部署命令 |
| --- | --- | --- |
| Cloudflare Pages（项目名 `qiumi-map`） | `dist/` 静态产物 | `npm run deploy:pages`（内部先执行 `npm run build`） |
| Cloudflare Worker | Hono API、CORS、Cron | `npm run deploy:worker` |
| Cloudflare D1（库名 `qiumi-map`） | 7 张表 | `npm run db:migrate:remote`（结构变更时执行新迁移文件） |

完整更新（前后端一起）：`npm run build && npm run deploy:worker && npm run deploy:pages`。

### 11.2 按改动类型选择流程

- 只改前端：构建并部署 Pages。
- 只改 Worker 路由：部署 Worker。
- 改表结构：新建迁移文件 → 先 `--local` 验证 → 再 `--remote` 执行，并确保 Worker 代码兼容新结构。
- Cron Triggers 与 D1 绑定都写在 `wrangler.toml` 中，该文件含密钥且**不在版本库**，需要在部署环境自行维护。

### 11.3 静态资源行为

`public/_headers` 为 `/assets/*` 与 `/fonts/*` 设置长缓存（immutable）、为 `*.html` 设置 `no-cache`；`public/_redirects` 的 `/* /index.html 200` 把任意路径回退到 SPA 入口。前端页面未更新时可强刷浏览器（Ctrl+F5）。

### 11.4 常用排障命令

```bash
npx wrangler tail                                  # Worker 实时日志
npx wrangler whoami                                # 检查登录账号
npx wrangler d1 execute qiumi-map --remote --command "SELECT * FROM maps LIMIT 5"
npx wrangler d1 execute qiumi-map --local  --command "SELECT * FROM maps LIMIT 5"
npx wrangler d1 export qiumi-map --remote --output backup.sql   # 备份
```

更多修改场景与工作流说明见 [DEPLOYMENT.md](./DEPLOYMENT.md)。

---

## 12. 安全边界与设计取舍

以下均为当前实现的客观行为，部署到公开环境前请据此评估：

- **密钥管理**：`.env.local`、`wrangler.toml`、`.dev.vars` 已被 [.gitignore](./.gitignore) 排除；`VITE_*` 变量会打进前端构建产物，属于公开信息，只应放允许公开的浏览器端 Key；Worker 端密钥建议改用 `wrangler secret`；仓库公开前检查历史提交中是否曾包含密钥配置文件，如有则轮换。
- **接口鉴权**：当前 API 未实现身份鉴权，`map_id` 事实上就是访问凭证；CORS 回显任意请求来源。单地图模式下这个 ID 作为 `DEFAULT_MAP_ID` 常量写在 [src/lib/config.ts](./src/lib/config.ts) 中，会随公开仓库一起公开，任何看到仓库的人都能读写这张地图。若仓库或站点公开，建议先补一层鉴权（或至少限制来源），不要依赖「ID 不被人知道」。
- **分享码**：只是对精简数据的 Base64 编码，没有签名、校验或有效期，拿到码即可解出内容，不能作为访问控制手段。
- **导入去重**：城市用 `INSERT OR IGNORE` 规避同名冲突，分类 / 标记 / 路线直接 `INSERT`，重复导入可能产生重复数据。
- **同步一致性**：无版本号、无服务端冲突仲裁，客户端按变更到达顺序覆盖（后写生效）；正在编辑同一标记时界面会提示刷新。变更日志只保留 7 天，长时间离线需要用 `/full` 或 `/export` 全量兜底。
- **导入日志**：`/import` 与 `/import-code` 通过 `created_at = timestamp` 回查新插入行来生成变更日志，依赖时间戳精确匹配。
- **删除约定**：删除城市保留其标记与路线；删除分类会把标记归为未分类；删除标记 / 路线为物理删除。

---

## 13. 常见问题

**Q：克隆后地图空白、搜索无结果或接口报错？**
A：多半是缺少不入库的 `.env.local`（高德 Key）或 `wrangler.toml`（D1 绑定）。补齐后重新执行 `npm run build`，构建产物中的环境变量才会更新。

**Q：本地看不到线上数据？**
A：Wrangler 的本地 D1 是独立 SQLite 实例，与远端完全隔离，先执行 `npm run db:migrate:local` 初始化。

**Q：代码 push 到 GitHub 了，为什么域名还是旧版？**
A：仓库没有配置 CI/CD，`git push` 只是备份，不会触发 Cloudflare 部署。要更新域名必须执行 `npm run deploy:worker` 和 `npm run deploy:pages`，完整流程见 [16. 更新部署 SOP](#16-更新部署-sop)。

**Q：为什么不用输入地图 ID 了？旧链接还能用吗？**
A：全站固定使用 `DEFAULT_MAP_ID`，首页一键进入 `/map`；老链接 `/#/m/hnapBCCD`（以及其他任意 ID）都会重定向到 `/#/map`。要换专属地图，改 [src/lib/config.ts](./src/lib/config.ts) 里的常量并重新构建。

**Q：换数据库或本地开发时地图不存在怎么办？**
A：加载前会调用 `POST /api/maps/:mapId/ensure`，幂等地建出这张地图与预置城市/分类；已存在时直接返回，不会改动已有标记。

**Q：删除城市后标记和路线还在吗？**
A：在。只删城市记录、不做级联删除，重新添加同名城市即可看到原有数据。

**Q：分享码可以当密码用吗？**
A：不可以，它是纯 Base64 编码，没有鉴权能力。

**Q：移动端找不到「绑定同步文件」？**
A：File System Access API 主要支持 Chrome / Edge 桌面端，其他浏览器降级为普通 JSON 下载 / 上传。

**Q：离线很久后回来数据对不上？**
A：变更日志只保留 7 天，超过窗口后增量同步无法补齐，请通过全量加载或导出 / 导入重建。

**Q：想改某个细节从哪里入手？**
A：[DEPLOYMENT.md](./DEPLOYMENT.md) 列出了常见修改场景与对应文件：首页 `HomePage.tsx`、标记抽屉 `MarkerDrawer.tsx`、侧边面板 `SidePanel.tsx`、标记外观 `useAMap.ts` 的 `buildMarkerContent`、配色字体 `tailwind.config.js` 与 `globals.css`、API `worker/src/routes/`、表结构 `migrations/`。

---

## 14. 版本与维护

- 版本 `5.1.0` 见 [package.json](./package.json)；导出数据与分享码中的 `version` 为 `'5.1'`。
- 仓库以「秋米地图 v5.1 全量代码（Phase 1–9）」为初始提交，后续提交集中在移动端适配、标记与城市删除语义、Logo 与配色调整、搜索初始化修复，以及把密钥配置文件移出版本控制；完整演进见 `git log`。
- 提交信息沿用 `feat / fix / style / docs / chore` 前缀。
- 扩展指引：
  - 加字段 → 新建 `migrations/0002_xxx.sql`，local 与 remote 各执行一次。
  - 加实体 → Worker 路由 + `logChange` + `SyncClient.applyChange` + 前端 store / 组件 + `useOfflineQueue` 重放映射，缺任何一环都会导致多端或离线行为不一致。
  - 改视觉 → `tailwind.config.js` 与 `src/styles/globals.css` 中的 CSS 变量需同步（两处是双份定义）。
  - 改部署 → `package.json` scripts 与 `wrangler.toml`（不入库）。

---

## 15. 相关文档

- [DEPLOYMENT.md](./DEPLOYMENT.md)：本地开发环境、常见修改场景、Git 工作流、部署更新与排障命令。
- 本文面向「理解与维护项目」；具体某次部署操作以 `DEPLOYMENT.md` 与 `wrangler.toml` 的实际配置为准。

---

## 16. 更新部署 SOP

一句话结论：**仓库没有配置 CI/CD，`git push` 到 GitHub 只是代码备份，不会触发任何部署，也不会让域名变化。** 域名要看到新版本，必须在本地用 Wrangler 把 Worker 与前端产物部署到 Cloudflare；部署读取的是**本地当前代码和 `dist/`**，与 GitHub 上的内容无关。

```
本地改代码
├── A. 本地验证（dev + dev:worker + 本地 D1）  ← 不需要 push，不需要部署，随时可做
├── B. git commit + git push origin main       ← 只做备份，域名不变
└── C. wrangler login → deploy:worker → deploy:pages ← 只有这一步会让域名更新
```

因此推荐顺序是 **A → B → C**：先本地验证，再提交备份（保证线上版本与仓库一致），最后部署。跳步的直接后果：只做 A 则域名还是旧版；只做 B 则域名还是旧版；只做 C 则线上会跑一份仓库里没有的代码，之后难以追溯。

### 16.1 A. 本地验证

```bash
npm install                    # 首次或依赖变化后
npm run db:migrate:local       # 首次，或新增迁移文件后；本地 D1 与线上完全隔离
npm run dev:worker             # 终端 1：Worker，http://localhost:8787
npm run dev                    # 终端 2：前端，http://localhost:5173
npm run build                  # 类型检查 + 产出 dist/
```

浏览器打开 `http://localhost:5173` 验证交互，接口可用 `curl http://localhost:8787/api/maps/<mapId>/full` 检查。

- **本地能验证**：页面与路由、Worker 接口、D1 读写、导入导出、同步心跳、构建是否通过。
- **本地不能验证**：线上历史数据（本地 D1 是独立 SQLite，首次会由 `ensure` 建出一张空地图）、线上底图与 POI 搜索（高德 Key 通常绑定域名白名单，本地可能一直显示「地图加载中…」）、CDN 缓存与自定义域名绑定。
- 本地开发依赖两份不入库的文件：`.env.local` 与 `wrangler.toml`。修改 `.env.local` 后必须重新 `npm run build` 才会进入产物。

### 16.2 B. 提交并推送备份

```bash
git status
git add <改动文件>
git commit -m "feat/fix/docs: 描述"
git push origin main
```

这一步**不会**更新 `qiuxiaomi.site`。GitHub 仓库在此项目中只是代码备份与协作用途，没有任何 GitHub Actions / Webhook 与 Cloudflare 联动。

### 16.3 数据库结构变更（没有就跳过）

新增字段或表时创建递增迁移文件 `migrations/0002_xxx.sql`，先在本地验证，再对线上执行；执行前建议备份：

```bash
npx wrangler d1 export qiumi-map --remote --output backup.sql
npx wrangler d1 execute qiumi-map --local  --file=migrations/0002_xxx.sql
npx wrangler d1 execute qiumi-map --remote --file=migrations/0002_xxx.sql
```

`npm run db:migrate:remote` 跑的是 `0001_init.sql`，其中都是 `CREATE TABLE IF NOT EXISTS` / `CREATE INDEX IF NOT EXISTS`，可重复执行；但**不要改写 0001**，新结构一律新建迁移文件。

### 16.4 C-1. 确认 Cloudflare 登录

```bash
npx wrangler whoami            # 显示未登录时执行下一步
npx wrangler login             # 浏览器完成 OAuth
```

`wrangler.toml` 只在本地、已被 [.gitignore](./.gitignore) 排除，里面包含 `[routes]`（`pattern = "qiuxiaomi.site/api/*"`、`zone_name = "qiuxiaomi.site"`）、`[[d1_databases]]`、`[vars]` 与 `[triggers]`。换机器或重新克隆时不会自动存在，缺了它 Worker 无法绑到自定义域名，也无法连 D1。

### 16.5 C-2. 部署（顺序：先 Worker，后 Pages）

```bash
npm run deploy:worker          # 部署 Hono API、/api/* 路由、Cron
npm run deploy:pages           # 内部先 npm run build，再 wrangler pages deploy dist --project-name=qiumi-map
```

也可以一条命令完成：

```bash
npm run build && npm run deploy:worker && npm run deploy:pages
```

**必须先 Worker 再 Pages**：前端加载地图前会调用 `POST /api/maps/:mapId/ensure`；若只发前端而 Worker 还是旧版，这个接口会 404，页面直接加载失败。Custom domain 的链路是：域名 DNS 托管在 Cloudflare → Pages 项目 `qiumi-map` 提供静态站 → Worker 通过 `qiuxiaomi.site/api/*` 路由提供 API → Worker 绑定 D1 库 `qiumi-map`。

### 16.6 C-3. 线上验证

```bash
npx wrangler tail              # 实时查看 Worker 日志
curl -I https://qiuxiaomi.site/api/maps/hnapBCCD/full
```

浏览器检查清单：

1. 打开 `https://qiuxiaomi.site` 并强刷（Ctrl+F5）；`public/_headers` 让 HTML 不缓存、静态资源长缓存，强刷可排除缓存干扰。
2. 首页只剩「✦ 进入我们的地图」一个按钮，没有地图 ID 输入框。
3. 点击后 URL 为 `#/map`；旧链接 `#/m/hnapBCCD` 会重定向到 `#/map`；顶部不再显示 `ID:`。
4. `/api/maps/hnapBCCD/full` 返回 200，`ensure` 返回 `created: false`（说明复用了原有地图，**不会覆盖既有标记**）。
5. 高德底图、POI 搜索、路线规划正常；协作栏与数据面板可用。
6. 若 `wrangler tail` 出现 404 / 500，优先确认是否漏发 Worker 或 `wrangler.toml` 路由是否生效。

### 16.7 回滚

- **前端**：在 Cloudflare 控制台的 Pages 项目 `qiumi-map` 部署历史里回滚到上一个 deployment；或本地切回上一版代码后重新 `npm run deploy:pages`。
- **Worker**：本地回到上一版代码重新 `npm run deploy:worker`。
- **数据库**：迁移不可逆时用 16.3 的 `backup.sql` 恢复，操作前先停写入。

### 16.8 常见坑

| 现象 | 原因 | 处理 |
| --- | --- | --- |
| push 之后域名没变化 | 没有 CI/CD，push 只备份 | 执行 16.5 的部署命令 |
| 页面加载失败、ensure 404 | 只发了 Pages、漏发 Worker | `npm run deploy:worker` |
| 本地有数据、线上是空的 | 本地 D1 与线上 D1 隔离 | 用导入/导出或迁移同步，不要直接拷文件 |
| 本地底图一直「地图加载中…」 | 高德 Key 绑定了域名白名单 | 以线上验证为准，本地只验证逻辑 |
| 部署报「Not logged in」 | Wrangler 登录态过期 | `npx wrangler login` 后重试 |
| 改了 `.env.local` 没生效 | 环境变量在构建时注入 | 重新 `npm run build` 再部署 |
| Worker 没绑到自定义域名 | `wrangler.toml` 丢失（不入库） | 从备份恢复该文件再部署 |
