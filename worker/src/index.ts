// worker/src/index.ts
// 秋米地图 v5.1 — Cloudflare Worker 入口
// Hono 框架，D1 数据库绑定，Cron Triggers 定时清理

import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { logger } from 'hono/logger';
import { mapRoutes } from './routes/maps';
import { cityRoutes } from './routes/cities';
import { markerRoutes } from './routes/markers';
import { categoryRoutes } from './routes/categories';
import { routeRoutes } from './routes/routes';
import { syncRoutes } from './routes/sync';

export interface Env {
  DB: D1Database;
  AMAP_KEY: string;
  AMAP_SECURITY_CODE: string;
}

const app = new Hono<{ Bindings: Env }>();

// 中间件
app.use('*', logger());
app.use('*', cors({
  origin: (origin: string) => origin,
  allowMethods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
  allowHeaders: ['Content-Type'],
}));

// 路由挂载
app.route('/api/maps', mapRoutes);
app.route('/api/maps/:mapId/cities', cityRoutes);
app.route('/api/maps/:mapId/markers', markerRoutes);
app.route('/api/maps/:mapId/categories', categoryRoutes);
app.route('/api/maps/:mapId/routes', routeRoutes);
app.route('/api/maps/:mapId', syncRoutes);

// 统一错误处理
app.onError((err: Error, c) => {
  console.error('Unhandled error:', err);
  return c.json({ code: 500, data: null, message: '服务器内部错误' }, 500);
});

// 404 处理
app.notFound((c) => {
  return c.json({ code: 404, data: null, message: '接口不存在' }, 404);
});

// Worker 导出
export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    return app.fetch(request, env, ctx);
  },

  // Cron Triggers: 每分钟执行一次
  async scheduled(_event: ScheduledEvent, env: Env, _ctx: ExecutionContext): Promise<void> {
    // 清理 2 分钟无活动的在线状态
    await env.DB.prepare(
      `DELETE FROM presence WHERE last_active < datetime('now', '-2 minutes')`
    ).run();
    // 清理 7 天前的变更日志
    await env.DB.prepare(
      `DELETE FROM changes WHERE timestamp < datetime('now', '-7 days')`
    ).run();
  },
};
