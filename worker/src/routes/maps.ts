// worker/src/routes/maps.ts
// 地图空间 API 路由 — Phase 2 实现

import { Hono } from 'hono';
import type { Env } from '../index';
import { generateMapId } from '../utils/id';
import { initPresetData } from '../preset';
import { logChange, parseMarkerRow, success, error } from '../utils/db';

export const mapRoutes = new Hono<{ Bindings: Env }>();

// POST /api/maps — 创建新地图空间
mapRoutes.post('/', async (c) => {
  const body = await c.req.json().catch(() => ({}));
  const name = String(body.name || '').trim();
  const description = String(body.description || '').trim();

  if (!name) {
    return c.json(error('地图名称不能为空'), 400);
  }

  const mapId = generateMapId();

  // 插入 maps 表
  await c.env.DB.prepare(
    `INSERT INTO maps (map_id, name, description) VALUES (?, ?, ?)`
  ).bind(mapId, name, description).run();

  // 初始化预设城市和分类
  await initPresetData(c.env.DB, mapId);

  // 查询创建后的完整记录
  const row = await c.env.DB.prepare(
    `SELECT map_id, name, description, settings, created_at, updated_at FROM maps WHERE map_id = ?`
  ).bind(mapId).first();

  // 记录变更日志
  const timestamp = new Date().toISOString();
  await logChange(c.env.DB, mapId, 'map', mapId, 'create', JSON.stringify({ name, description }), timestamp);

  return c.json(success({
    map_id: mapId,
    name,
    description,
    created_at: String(row?.created_at ?? timestamp),
  }, '地图空间创建成功'), 201);
});

// POST /api/maps/:mapId/ensure — 确保固定地图空间存在（幂等）
mapRoutes.post('/:mapId/ensure', async (c) => {
  const mapId = c.req.param('mapId');

  const existing = await c.env.DB.prepare(
    `SELECT map_id FROM maps WHERE map_id = ?`
  ).bind(mapId).first();

  if (existing) {
    return c.json(success({ map_id: mapId, created: false }));
  }

  const name = '秋米地图';
  await c.env.DB.prepare(
    `INSERT INTO maps (map_id, name, description) VALUES (?, ?, ?)`
  ).bind(mapId, name, '').run();

  await initPresetData(c.env.DB, mapId);

  const timestamp = new Date().toISOString();
  await logChange(c.env.DB, mapId, 'map', mapId, 'create', JSON.stringify({ name, description: '' }), timestamp);

  return c.json(success({ map_id: mapId, created: true }), 201);
});

// GET /api/maps/:mapId/full — 获取完整数据（页面初始化加载）
mapRoutes.get('/:mapId/full', async (c) => {
  const mapId = c.req.param('mapId');

  // 查询地图空间
  const mapRow = await c.env.DB.prepare(
    `SELECT map_id, name, description, settings, created_at, updated_at FROM maps WHERE map_id = ?`
  ).bind(mapId).first();

  if (!mapRow) {
    return c.json(error('地图空间不存在', 404), 404);
  }

  // 并行查询所有关联数据
  const [citiesResult, categoriesResult, markersResult, routesResult] = await Promise.all([
    c.env.DB.prepare(
      `SELECT id, map_id, name, lat, lng, zoom, cover_emoji, sort_order, created_at, updated_at FROM cities WHERE map_id = ? ORDER BY sort_order`
    ).bind(mapId).all(),
    c.env.DB.prepare(
      `SELECT id, map_id, city, name, emoji, color, sort_order, created_at FROM categories WHERE map_id = ? ORDER BY city, sort_order`
    ).bind(mapId).all(),
    c.env.DB.prepare(
      `SELECT * FROM markers WHERE map_id = ? ORDER BY created_at`
    ).bind(mapId).all(),
    c.env.DB.prepare(
      `SELECT * FROM routes WHERE map_id = ? ORDER BY created_at`
    ).bind(mapId).all(),
  ]);

  const cities = (citiesResult.results ?? []).map((r: Record<string, unknown>) => ({
    id: String(r.id),
    map_id: String(r.map_id),
    name: String(r.name),
    lat: Number(r.lat),
    lng: Number(r.lng),
    zoom: Number(r.zoom),
    cover_emoji: String(r.cover_emoji ?? ''),
    sort_order: Number(r.sort_order ?? 0),
    created_at: String(r.created_at),
    updated_at: String(r.updated_at),
  }));

  const categories = (categoriesResult.results ?? []).map((r: Record<string, unknown>) => ({
    id: String(r.id),
    map_id: String(r.map_id),
    city: String(r.city),
    name: String(r.name),
    emoji: String(r.emoji ?? '📍'),
    color: String(r.color ?? '#B8A99A'),
    sort_order: Number(r.sort_order ?? 0),
    created_at: String(r.created_at),
  }));

  const markers = (markersResult.results ?? []).map(parseMarkerRow);

  const routes = (routesResult.results ?? []).map((r: Record<string, unknown>) => ({
    id: String(r.id),
    map_id: String(r.map_id),
    city: String(r.city),
    name: String(r.name),
    travel_mode: String(r.travel_mode),
    waypoints: JSON.parse(String(r.waypoints ?? '[]')),
    polyline: String(r.polyline ?? ''),
    distance: Number(r.distance ?? 0),
    duration: Number(r.duration ?? 0),
    created_by: String(r.created_by ?? ''),
    created_at: String(r.created_at),
    updated_at: String(r.updated_at),
  }));

  const settings = JSON.parse(String(mapRow.settings ?? '{}'));

  return c.json(success({
    map: {
      map_id: String(mapRow.map_id),
      name: String(mapRow.name),
      description: String(mapRow.description ?? ''),
      settings,
      created_at: String(mapRow.created_at),
      updated_at: String(mapRow.updated_at),
    },
    cities,
    categories,
    markers,
    routes,
    server_time: new Date().toISOString(),
  }));
});

// PATCH /api/maps/:mapId — 更新地图空间信息（名称、设置等）
mapRoutes.patch('/:mapId', async (c) => {
  const mapId = c.req.param('mapId');
  const body = await c.req.json().catch(() => ({}));

  // 检查地图是否存在
  const existing = await c.env.DB.prepare(
    `SELECT map_id, settings FROM maps WHERE map_id = ?`
  ).bind(mapId).first();

  if (!existing) {
    return c.json(error('地图空间不存在', 404), 404);
  }

  // 构建更新字段
  const updates: string[] = [];
  const values: unknown[] = [];

  if (body.name !== undefined) {
    updates.push('name = ?');
    values.push(String(body.name));
  }
  if (body.description !== undefined) {
    updates.push('description = ?');
    values.push(String(body.description));
  }
  if (body.settings !== undefined) {
    const currentSettings = JSON.parse(String(existing.settings ?? '{}'));
    const newSettings = { ...currentSettings, ...body.settings };
    updates.push('settings = ?');
    values.push(JSON.stringify(newSettings));
  }

  if (updates.length === 0) {
    return c.json(error('没有需要更新的字段'), 400);
  }

  updates.push(`updated_at = datetime('now')`);
  values.push(mapId);

  await c.env.DB.prepare(
    `UPDATE maps SET ${updates.join(', ')} WHERE map_id = ?`
  ).bind(...values).run();

  // 查询更新后的记录
  const updated = await c.env.DB.prepare(
    `SELECT map_id, name, description, settings, created_at, updated_at FROM maps WHERE map_id = ?`
  ).bind(mapId).first();

  // 记录变更日志
  const timestamp = new Date().toISOString();
  await logChange(c.env.DB, mapId, 'map', mapId, 'update', JSON.stringify(body), timestamp);

  const settings = JSON.parse(String(updated?.settings ?? '{}'));

  return c.json(success({
    map_id: String(updated?.map_id ?? mapId),
    name: String(updated?.name ?? ''),
    description: String(updated?.description ?? ''),
    settings,
    created_at: String(updated?.created_at ?? ''),
    updated_at: String(updated?.updated_at ?? ''),
  }));
});
