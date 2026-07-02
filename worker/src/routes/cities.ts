// worker/src/routes/cities.ts
// 城市 API 路由 — Phase 2 实现

import { Hono } from 'hono';
import type { Env } from '../index';
import { logChange, success, error } from '../utils/db';

export const cityRoutes = new Hono<{ Bindings: Env }>();

// POST /api/maps/:mapId/cities — 添加城市
cityRoutes.post('/', async (c) => {
  const mapId = c.req.param('mapId')!;
  const body = await c.req.json().catch(() => ({}));

  const name = String(body.name || '').trim();
  const lat = Number(body.lat);
  const lng = Number(body.lng);
  const zoom = body.zoom !== undefined ? Number(body.zoom) : 11;
  const coverEmoji = String(body.cover_emoji || '🏙️');

  if (!name) {
    return c.json(error('城市名称不能为空'), 400);
  }
  if (isNaN(lat) || isNaN(lng)) {
    return c.json(error('经纬度无效'), 400);
  }

  // 检查地图是否存在
  const mapExists = await c.env.DB.prepare(
    `SELECT 1 FROM maps WHERE map_id = ?`
  ).bind(mapId).first();
  if (!mapExists) {
    return c.json(error('地图空间不存在', 404), 404);
  }

  // 检查城市是否已存在
  const existing = await c.env.DB.prepare(
    `SELECT 1 FROM cities WHERE map_id = ? AND name = ?`
  ).bind(mapId, name).first();
  if (existing) {
    return c.json(error('城市已存在', 409), 409);
  }

  // 获取 sort_order
  const maxOrder = await c.env.DB.prepare(
    `SELECT COALESCE(MAX(sort_order), -1) + 1 as next_order FROM cities WHERE map_id = ?`
  ).bind(mapId).first();
  const sortOrder = Number(maxOrder?.next_order ?? 0);

  // 插入城市
  await c.env.DB.prepare(
    `INSERT INTO cities (map_id, name, lat, lng, zoom, cover_emoji, sort_order)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).bind(mapId, name, lat, lng, zoom, coverEmoji, sortOrder).run();

  // 查询创建后的记录
  const row = await c.env.DB.prepare(
    `SELECT id, map_id, name, lat, lng, zoom, cover_emoji, sort_order, created_at, updated_at FROM cities WHERE map_id = ? AND name = ?`
  ).bind(mapId, name).first();

  // 记录变更日志（完整 city 对象，供其他客户端 addCity 同步）
  const timestamp = new Date().toISOString();
  const cityData = {
    id: String(row?.id ?? ''),
    map_id: mapId,
    name,
    lat,
    lng,
    zoom,
    cover_emoji: coverEmoji,
    sort_order: sortOrder,
    created_at: String(row?.created_at ?? timestamp),
    updated_at: String(row?.updated_at ?? timestamp),
  };
  const createdBy = String(body.created_by || '');
  await logChange(
    c.env.DB, mapId, 'city', name, 'create',
    JSON.stringify(cityData),
    timestamp, createdBy
  );

  return c.json(success(cityData, '城市添加成功'), 201);
});

// DELETE /api/maps/:mapId/cities/:cityName — 删除城市（级联删除）
cityRoutes.delete('/:cityName', async (c) => {
  const mapId = c.req.param('mapId')!;
  const cityName = c.req.param('cityName')!;

  // 检查城市是否存在
  const city = await c.env.DB.prepare(
    `SELECT id FROM cities WHERE map_id = ? AND name = ?`
  ).bind(mapId, cityName).first();
  if (!city) {
    return c.json(error('城市不存在', 404), 404);
  }

  // 查询级联删除清单（供其他客户端清理本地数据）
  const [markersResult, categoriesResult, routesResult] = await Promise.all([
    c.env.DB.prepare(
      `SELECT id FROM markers WHERE map_id = ? AND city = ?`
    ).bind(mapId, cityName).all(),
    c.env.DB.prepare(
      `SELECT id FROM categories WHERE map_id = ? AND city = ?`
    ).bind(mapId, cityName).all(),
    c.env.DB.prepare(
      `SELECT id FROM routes WHERE map_id = ? AND city = ?`
    ).bind(mapId, cityName).all(),
  ]);

  const markerIds = (markersResult.results ?? []).map((r: Record<string, unknown>) => String(r.id));
  const categoryIds = (categoriesResult.results ?? []).map((r: Record<string, unknown>) => String(r.id));
  const routeIds = (routesResult.results ?? []).map((r: Record<string, unknown>) => String(r.id));

  // 批量级联删除：标记、分类、路线、城市
  await c.env.DB.batch([
    c.env.DB.prepare(
      `DELETE FROM markers WHERE map_id = ? AND city = ?`
    ).bind(mapId, cityName),
    c.env.DB.prepare(
      `DELETE FROM categories WHERE map_id = ? AND city = ?`
    ).bind(mapId, cityName),
    c.env.DB.prepare(
      `DELETE FROM routes WHERE map_id = ? AND city = ?`
    ).bind(mapId, cityName),
    c.env.DB.prepare(
      `DELETE FROM cities WHERE map_id = ? AND name = ?`
    ).bind(mapId, cityName),
  ]);

  // 记录变更日志（包含级联删除清单，供其他客户端同步清理）
  const timestamp = new Date().toISOString();
  const cascadeData = JSON.stringify({
    city_name: cityName,
    cascade: {
      marker_ids: markerIds,
      category_ids: categoryIds,
      route_ids: routeIds,
    },
  });
  await logChange(c.env.DB, mapId, 'city', cityName, 'delete', cascadeData, timestamp);

  return c.json(success(null, '城市已删除'));
});

// PATCH /api/maps/:mapId/cities/:cityName — 更新城市信息（缩放级别、emoji 等）
cityRoutes.patch('/:cityName', async (c) => {
  const mapId = c.req.param('mapId')!;
  const cityName = c.req.param('cityName')!;
  const body = await c.req.json().catch(() => ({}));

  // 检查城市是否存在
  const existing = await c.env.DB.prepare(
    `SELECT id FROM cities WHERE map_id = ? AND name = ?`
  ).bind(mapId, cityName).first();
  if (!existing) {
    return c.json(error('城市不存在', 404), 404);
  }

  const updates: string[] = [];
  const values: unknown[] = [];

  if (body.zoom !== undefined) {
    updates.push('zoom = ?');
    values.push(Number(body.zoom));
  }
  if (body.cover_emoji !== undefined) {
    updates.push('cover_emoji = ?');
    values.push(String(body.cover_emoji));
  }
  if (body.lat !== undefined) {
    updates.push('lat = ?');
    values.push(Number(body.lat));
  }
  if (body.lng !== undefined) {
    updates.push('lng = ?');
    values.push(Number(body.lng));
  }
  if (body.sort_order !== undefined) {
    updates.push('sort_order = ?');
    values.push(Number(body.sort_order));
  }

  if (updates.length === 0) {
    return c.json(error('没有需要更新的字段'), 400);
  }

  updates.push(`updated_at = datetime('now')`);
  values.push(mapId, cityName);

  await c.env.DB.prepare(
    `UPDATE cities SET ${updates.join(', ')} WHERE map_id = ? AND name = ?`
  ).bind(...values).run();

  // 查询更新后的记录
  const row = await c.env.DB.prepare(
    `SELECT id, map_id, name, lat, lng, zoom, cover_emoji, sort_order, created_at, updated_at FROM cities WHERE map_id = ? AND name = ?`
  ).bind(mapId, cityName).first();

  // 记录变更日志
  const timestamp = new Date().toISOString();
  await logChange(c.env.DB, mapId, 'city', cityName, 'update', JSON.stringify(body), timestamp);

  return c.json(success({
    id: String(row?.id ?? ''),
    map_id: mapId,
    name: cityName,
    lat: Number(row?.lat ?? 0),
    lng: Number(row?.lng ?? 0),
    zoom: Number(row?.zoom ?? 11),
    cover_emoji: String(row?.cover_emoji ?? ''),
    sort_order: Number(row?.sort_order ?? 0),
    created_at: String(row?.created_at ?? ''),
    updated_at: String(row?.updated_at ?? ''),
  }));
});
