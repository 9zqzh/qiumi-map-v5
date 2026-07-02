// worker/src/routes/routes.ts
// 路线 API 路由 — Phase 5 实现
// 规范 §5.7 — CRUD 接口
// 规范 §11.4 — v5.1 初版前端路线规划，后端仅存储 polyline/distance/duration

import { Hono } from 'hono';
import type { Env } from '../index';
import { logChange, success, error } from '../utils/db';

export const routeRoutes = new Hono<{ Bindings: Env }>();

const VALID_TRAVEL_MODES = ['driving', 'walking', 'riding', 'transit'];

/** 将 route 行解析为前端期望的格式（waypoints 从 JSON 还原为数组） */
function parseRouteRow(row: Record<string, unknown>) {
  return {
    id: String(row.id),
    map_id: row.map_id,
    city: row.city,
    name: row.name,
    travel_mode: row.travel_mode,
    waypoints: JSON.parse((row.waypoints as string) || '[]'),
    polyline: row.polyline || '',
    distance: Number(row.distance) || 0,
    duration: Number(row.duration) || 0,
    created_by: row.created_by || '',
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

// POST / — 创建路线（spec §5.7）
routeRoutes.post('/', async (c) => {
  const mapId = c.req.param('mapId')!;
  const body = await c.req.json().catch(() => ({}));

  const city = String(body.city || '').trim();
  const name = String(body.name || '').trim();
  const travelMode = String(body.travel_mode || 'driving');

  if (!city) return c.json(error('城市不能为空'), 400);
  if (!name) return c.json(error('路线名称不能为空'), 400);
  if (name.length > 50) return c.json(error('路线名称不能超过 50 字符'), 400);
  if (!VALID_TRAVEL_MODES.includes(travelMode)) {
    return c.json(error('出行方式无效，应为 driving|walking|riding|transit'), 400);
  }

  // 校验 waypoints（spec §11.2: ≤ 20, ≥ 2, lat/lng 范围合法）
  const waypoints = Array.isArray(body.waypoints) ? body.waypoints : [];
  if (waypoints.length > 20) return c.json(error('途经点数量不能超过 20'), 400);
  if (waypoints.length < 2) return c.json(error('至少需要 2 个途经点'), 400);
  for (const wp of waypoints) {
    const lat = Number(wp.lat);
    const lng = Number(wp.lng);
    if (isNaN(lat) || lat < -90 || lat > 90) return c.json(error('途经点纬度无效'), 400);
    if (isNaN(lng) || lng < -180 || lng > 180) return c.json(error('途经点经度无效'), 400);
  }

  // 前端路线规划结果（§11.4: v5.1 初版前端调用高德 API）
  const polyline = String(body.polyline || '');
  const distance = Number(body.distance) || 0;
  const duration = Number(body.duration) || 0;
  const createdBy = String(body.created_by || '');

  // 检查地图是否存在
  const mapExists = await c.env.DB.prepare(
    `SELECT 1 FROM maps WHERE map_id = ?`
  ).bind(mapId).first();
  if (!mapExists) return c.json(error('地图空间不存在', 404), 404);

  // 插入路线
  await c.env.DB.prepare(
    `INSERT INTO routes (map_id, city, name, travel_mode, waypoints, polyline, distance, duration, created_by)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).bind(
    mapId, city, name, travelMode,
    JSON.stringify(waypoints), polyline, distance, duration, createdBy
  ).run();

  // 查询创建后的记录（使用 last_insert_rowid() 精确获取刚插入的行）
  const row = await c.env.DB.prepare(
    `SELECT * FROM routes WHERE id = last_insert_rowid()`
  ).first();

  const route = parseRouteRow(row as Record<string, unknown>);

  // 记录变更日志（spec §6.3: route:create）
  const timestamp = new Date().toISOString();
  await logChange(c.env.DB, mapId, 'route', route.id, 'create', JSON.stringify(route), timestamp, createdBy);

  return c.json(success(route, '路线创建成功'), 201);
});

// PATCH /:routeId — 更新路线（spec §5.7）
routeRoutes.patch('/:routeId', async (c) => {
  const mapId = c.req.param('mapId')!;
  const routeId = c.req.param('routeId')!;
  const body = await c.req.json().catch(() => ({}));

  // 检查路线是否存在
  const existing = await c.env.DB.prepare(
    `SELECT * FROM routes WHERE id = ? AND map_id = ?`
  ).bind(routeId, mapId).first();
  if (!existing) return c.json(error('路线不存在', 404), 404);

  // 动态构建 UPDATE 语句
  const updates: string[] = [];
  const values: unknown[] = [];

  if (body.name !== undefined) {
    const nameVal = String(body.name).trim();
    if (nameVal.length > 50) return c.json(error('路线名称不能超过 50 字符'), 400);
    updates.push('name = ?'); values.push(nameVal);
  }
  if (body.travel_mode !== undefined) {
    const mode = String(body.travel_mode);
    if (!VALID_TRAVEL_MODES.includes(mode)) return c.json(error('出行方式无效'), 400);
    updates.push('travel_mode = ?'); values.push(mode);
  }
  if (body.waypoints !== undefined) {
    const wps = Array.isArray(body.waypoints) ? body.waypoints : [];
    if (wps.length > 20) return c.json(error('途经点数量不能超过 20'), 400);
    for (const wp of wps) {
      const lat = Number(wp.lat);
      const lng = Number(wp.lng);
      if (isNaN(lat) || lat < -90 || lat > 90) return c.json(error('途经点纬度无效'), 400);
      if (isNaN(lng) || lng < -180 || lng > 180) return c.json(error('途经点经度无效'), 400);
    }
    updates.push('waypoints = ?'); values.push(JSON.stringify(wps));
  }
  if (body.polyline !== undefined) { updates.push('polyline = ?'); values.push(String(body.polyline)); }
  if (body.distance !== undefined) { updates.push('distance = ?'); values.push(Number(body.distance) || 0); }
  if (body.duration !== undefined) { updates.push('duration = ?'); values.push(Number(body.duration) || 0); }

  if (updates.length === 0) return c.json(error('没有需要更新的字段'), 400);

  updates.push(`updated_at = datetime('now')`);
  values.push(routeId, mapId);

  await c.env.DB.prepare(
    `UPDATE routes SET ${updates.join(', ')} WHERE id = ? AND map_id = ?`
  ).bind(...values).run();

  // 查询更新后的记录
  const row = await c.env.DB.prepare(
    `SELECT * FROM routes WHERE id = ? AND map_id = ?`
  ).bind(routeId, mapId).first();
  const route = parseRouteRow(row as Record<string, unknown>);

  // 记录变更日志（spec §6.3: route:update）
  const updatedBy = String(body.updated_by || '');
  const timestamp = new Date().toISOString();
  await logChange(c.env.DB, mapId, 'route', routeId, 'update', JSON.stringify(body), timestamp, updatedBy);

  return c.json(success(route));
});

// DELETE /:routeId — 删除路线（spec §5.7）
routeRoutes.delete('/:routeId', async (c) => {
  const mapId = c.req.param('mapId')!;
  const routeId = c.req.param('routeId')!;
  const body = await c.req.json().catch(() => ({}));

  // 检查路线是否存在
  const existing = await c.env.DB.prepare(
    `SELECT 1 FROM routes WHERE id = ? AND map_id = ?`
  ).bind(routeId, mapId).first();
  if (!existing) return c.json(error('路线不存在', 404), 404);

  // 删除路线
  await c.env.DB.prepare(
    `DELETE FROM routes WHERE id = ? AND map_id = ?`
  ).bind(routeId, mapId).run();

  // 记录变更日志（spec §6.3: route:delete）
  const deletedBy = String(body.updated_by || '');
  const timestamp = new Date().toISOString();
  await logChange(c.env.DB, mapId, 'route', routeId, 'delete', JSON.stringify({ route_id: routeId }), timestamp, deletedBy);

  return c.json(success(null, '路线已删除'));
});
