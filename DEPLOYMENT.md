# 秋米地图 v5.1 — 修改与部署工作流指南

## 项目地址

- 线上站点：https://qiuxiaomi.site
- 项目路径：`C:\Users\14712\Desktop\qmm-v5\qiumi-map-v5\`
- Git 分支：main

---

## 一、本地开发环境

### 启动本地开发服务器

```bash
cd C:\Users\14712\Desktop\qmm-v5\qiumi-map-v5

# 终端 1：启动前端开发服务器（端口 5173）
npm run dev

# 终端 2：启动 Worker 本地开发服务器（端口 8787）
npm run dev:worker
```

前端访问 http://localhost:5173，API 请求自动代理到 http://localhost:8787。

### 本地数据库

本地开发使用 Wrangler 提供的本地 D1 实例（SQLite 文件），与远程数据库完全隔离。首次使用需要执行本地迁移：

```bash
npm run db:migrate:local
```

---

## 二、修改页面细节

### 前端代码结构

所有前端源码在 `src/` 目录下：

```
src/
├── routes/                    # 页面组件
│   ├── HomePage.tsx           # 首页（创建/加入地图）
│   ├── MapPage.tsx            # 地图编辑页（核心页面）
│   └── NotFoundPage.tsx       # 404 页面
├── components/
│   ├── city/                  # 城市相关组件
│   │   ├── CityGrid.tsx       # 城市网格
│   │   ├── CityCard.tsx       # 城市卡片
│   │   └── AddCityModal.tsx   # 添加城市弹窗
│   ├── map/                   # 地图相关组件
│   │   ├── MapView.tsx        # 地图容器
│   │   ├── SearchBar.tsx      # 搜索栏
│   │   ├── SearchResultList.tsx # 搜索结果列表
│   │   ├── SidePanel.tsx      # 侧边面板（标记列表+分类筛选+路线）
│   │   ├── MarkerDrawer.tsx   # 标记编辑抽屉
│   │   ├── DataPanel.tsx      # 数据管理面板（导入导出）
│   │   ├── CategoryModal.tsx  # 分类管理弹窗
│   │   ├── RoutePanel.tsx     # 路线规划面板
│   │   ├── RouteInfoBar.tsx   # 路线信息条
│   │   └── RouteModeButton.tsx # 路线模式按钮
│   ├── route/                 # 路线相关组件
│   │   └── RouteItem.tsx      # 路线列表项
│   └── common/                # 通用组件
│       ├── Modal.tsx          # 弹窗基础组件
│       ├── Toast.tsx          # 通知条
│       ├── ErrorBoundary.tsx  # 错误边界
│       ├── CollaborationBar.tsx # 协作状态栏
│       └── SiameseCatLogo.tsx # 暹罗猫 Logo
├── hooks/                     # 自定义 Hook
│   ├── useAMap.ts             # 高德地图生命周期管理
│   ├── useAMapSearch.ts       # POI 搜索
│   ├── useAMapRoute.ts        # 路线规划
│   ├── useSync.ts             # 轮询同步
│   ├── useOfflineQueue.ts     # 离线队列
│   ├── useSyncFile.ts         # File System Access API 同步
│   └── useDebounce.ts         # 防抖
├── stores/                    # Zustand 状态管理
│   ├── useMapStore.ts         # 地图空间
│   ├── useCityStore.ts        # 城市
│   ├── useMarkerStore.ts      # 标记与分类
│   ├── useRouteStore.ts       # 路线
│   └── useCollabStore.ts      # 协作状态
├── lib/                       # 工具库
│   ├── api.ts                 # API 客户端
│   ├── amap.ts                # 高德地图加载器
│   ├── sync.ts                # 轮询同步客户端
│   ├── offline.ts             # 离线存储
│   ├── id.ts                  # ID 生成
│   └── utils.ts               # 通用工具
├── styles/
│   ├── globals.css            # 全局样式 + CSS 变量
│   ├── animations.css         # 动画（标记出现/脉冲等）
│   └── fonts.css              # 自托管字体声明
├── types/                     # TypeScript 类型定义
└── main.tsx                   # 应用入口
```

### 后端代码结构

```
worker/src/
├── index.ts                   # Worker 入口（Hono + Cron）
├── preset.ts                  # 预设城市和分类数据
├── routes/
│   ├── maps.ts                # 地图空间 API
│   ├── cities.ts              # 城市 API
│   ├── markers.ts             # 标记 API
│   ├── categories.ts          # 分类 API
│   ├── routes.ts              # 路线 API
│   └── sync.ts                # 轮询同步 API（changes/heartbeat/import/export/share-code）
└── utils/
    ├── db.ts                  # 数据库工具函数
    └── id.ts                  # mapId 生成
```

### 常见修改场景

**修改首页样式**：编辑 `src/routes/HomePage.tsx`

**修改标记编辑抽屉**：编辑 `src/components/map/MarkerDrawer.tsx`

**修改侧边面板**：编辑 `src/components/map/SidePanel.tsx`

**修改地图标记外观**：编辑 `src/hooks/useAMap.ts` 中的 `buildMarkerContent` 函数

**修改颜色/字体/间距**：编辑 `tailwind.config.js` 或 `src/styles/globals.css`

**修改动画**：编辑 `src/styles/animations.css` 或 `tailwind.config.js` 的 keyframes

**修改 API 接口**：编辑 `worker/src/routes/` 下对应的路由文件

**修改数据库表结构**：创建新的迁移文件 `migrations/0002_xxx.sql`

---

## 三、版本控制工作流

### Git 基本操作

```bash
# 查看当前状态
git status

# 查看修改了什么
git diff

# 查看提交历史
git log --oneline

# 暂存修改的文件
git add <文件路径>          # 暂存指定文件
git add -A                  # 暂存所有修改

# 提交
git commit -m "feat(xxx): 描述"    # 新功能
git commit -m "fix(xxx): 描述"     # 修复
git commit -m "style(xxx): 描述"   # 样式
git commit -m "refactor(xxx): 描述" # 重构
```

### 分支策略（规范 §16.6）

```bash
# 创建功能分支
git checkout -b feature/搜索优化

# 在分支上开发、提交...
git add -A && git commit -m "feat(search): 优化搜索结果排序"

# 开发完成后合并回 main
git checkout main
git merge feature/搜索优化

# 删除功能分支
git branch -d feature/搜索优化
```

### 推送到远程仓库（可选）

如果你想在 GitHub/GitLab 上备份代码：

```bash
# 1. 在 GitHub 创建空仓库（不要勾选 README/gitignore）

# 2. 添加远程仓库
git remote add origin https://github.com/你的用户名/qiumi-map-v5.git

# 3. 推送
git push -u origin main
```

---

## 四、部署更新

### 修改前端代码后部署

```bash
cd C:\Users\14712\Desktop\qmm-v5\qiumi-map-v5

# 1. 构建前端
npm run build

# 2. 部署到 Cloudflare Pages
npm run deploy:pages

# 或者合并为一条命令（package.json 中已配置）
# npm run deploy:pages 会自动执行 build + pages deploy
```

部署完成后，https://qiuxiaomi.site 立即更新（CDN 全球加速，通常几秒内生效）。

### 修改后端代码后部署

```bash
# 部署 Worker 到 Cloudflare
npm run deploy:worker
```

### 修改数据库结构后部署

如果创建了新的迁移文件（如添加列、修改索引）：

```bash
# 在远程数据库执行新迁移
npx wrangler d1 execute qiumi-map --remote --file=migrations/0002_xxx.sql

# 本地开发也需要执行
npx wrangler d1 execute qiumi-map --local --file=migrations/0002_xxx.sql
```

### 完整部署（前端+后端一起更新）

```bash
npm run build && npm run deploy:worker && npm run deploy:pages
```

---

## 五、常用排查命令

```bash
# 查看 Worker 实时日志
npx wrangler tail

# 查询远程数据库
npx wrangler d1 execute qiumi-map --remote --command "SELECT * FROM maps LIMIT 5"

# 查询本地数据库
npx wrangler d1 execute qiumi-map --local --command "SELECT * FROM maps LIMIT 5"

# 导出数据库备份
npx wrangler d1 export qiumi-map --remote --output backup.sql

# 检查 wrangler 配置
npx wrangler whoami
```

---

## 六、环境变量

| 变量 | 位置 | 用途 |
|------|------|------|
| `VITE_API_BASE` | .env.local | 前端 API 基础路径（/api = 同域） |
| `VITE_AMAP_KEY` | .env.local | 高德 JS API Key（前端） |
| `VITE_AMAP_SECURITY_CODE` | .env.local | 高德安全密钥（前端） |
| `AMAP_KEY` | wrangler.toml [vars] | 高德 Key（Worker 端） |
| `AMAP_SECURITY_CODE` | wrangler.toml [vars] | 安全密钥（Worker 端） |

修改 .env.local 后需要重新 `npm run build` 才能生效。

---

## 七、注意事项

1. `.env.local` 包含 API 密钥，已在 .gitignore 中排除，不会被提交到 Git
2. `dist/` 是构建产物，已在 .gitignore 中排除
3. `node_modules/` 已在 .gitignore 中排除
4. `wrangler.toml` 包含 D1 database_id 和 AMAP 密钥，会提交到 Git。如果你使用远程仓库，建议将敏感信息改为环境变量或 wrangler secret
5. Pages 部署后 CDN 缓存约几秒内刷新。如果页面未更新，强刷浏览器（Ctrl+F5）
6. Worker 部署是原子的，新版本立即生效
