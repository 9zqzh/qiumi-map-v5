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

1. 在首页创建一张地图，或输入地图 ID 加入已有地图；分享码用于在数据面板导入他人导出的地图内容（见「数据管理」）。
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
| `/` | [HomePage.tsx](./src/routes/HomePage.tsx) | 创建地图（默认名「我的地图」）后跳转 `/m/:mapId`；或在输入框填写地图 ID 加入已有地图 |
| `/m/:mapId` | [MapPage.tsx](./src/routes/MapPage.tsx) | 核心编辑页：挂载时 `loadMap(mapId)` 拉全量数据、卸载时 `reset`；含加载/错误全屏态 |
| `*` | [NotFoundPage.tsx](./src/routes/NotFoundPage.tsx) | 404 提示与返回首页 |

地图页布局自上而下为：顶部工具栏（返回首页、地图名、地图 ID）→ 城市胶囊栏 → 主工作区（侧边面板 + 地图 + 浮动控件）→ 底部协作栏。没有城市时主工作区显示城市网格空态。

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

`DataPanel` 提供四类操作：导出为 `<mapId>.json`、导入 JSON、生成分享码并复制（`navigator.clipboard`，失败时降级 `execCommand`）、从分享码导入，以及绑定本地同步文件。导出内容包含 `version: '5.1'` 与 cities / categories / markers / routes 四类数组，不含内部 ID 与时间戳；分享码是同类数据的 Base64 编码，编码时做了中文兼容处理。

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
| [useMapStore](./src/stores/useMapStore.ts) | 服务端真源：`mapId`、`mapInfo`、cities / categories / markers / routes、`serverTime`、loading / error；`loadMap` 调 `MapApi.getFull`，另有 `applyUpdate`、`setFullData`、`reset` |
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
