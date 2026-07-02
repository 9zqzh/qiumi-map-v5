// worker/src/routes/markers.ts
// 标记 API 路由 — Phase 3 实现

import { Hono } from 'hono';
import type { Env } from '../index';
import { logChange, parseMarkerRow, success, error } from '../utils/db';

export const markerRoutes = new Hono<{ Bindings: Env }>();

// POST /api/maps/:mapId/markers — 创建标记
markerRoutes.post('/', async (c) => {
  const mapId = c.req.param('mapId')!;
  const body = await c.req.json().catch(() => ({}));

  const city = String(body.city || '').trim();
  const name = String(body.name || '').trim();
  const lat = Number(body.lat);
  const lng = Number(body.lng);

  if (!city) return c.json(error('城市不能为空'), 400);
  if (!name) return c.json(error('标记名称不能为空'), 400);
  if (isNaN(lat) || isNaN(lng)) return c.json(error('经纬度无效'), 400);

  // 解析样式字段（从嵌套 style 对象拆平为独立列）
  const style = body.style || {};
  const textColor = String(style.text_color || '#2C2416');
  const fontSize = Number(style.font_size ?? 14);
  const fontBold = style.font_bold ? 1 : 0;
  const strokeWidth = Number(style.stroke_width ?? 2);
  const iconType = String(style.icon_type || 'pin');

  const category = String(body.category || 'uncategorized');
  const address = String(body.address || '');
  const notes = String(body.notes || '');
  const rating = Number(body.rating ?? 0);
  const tags = JSON.stringify(Array.isArray(body.tags) ? body.tags : []);
  const createdBy = String(body.created_by || '');

  // 检查地图是否存在
  const mapExists = await c.env.DB.prepare(
    `SELECT 1 FROM maps WHERE map_id = ?`
  ).bind(mapId).first();
  if (!mapExists) return c.json(error('地图空间不存在', 404), 404);

  // 插入标记
  await c.env.DB.prepare(
    `INSERT INTO markers (map_id, city, name, category, address, notes, lat, lng,
      text_color, font_size, font_bold, stroke_width, icon_type, rating, tags, created_by, updated_by)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).bind(
    mapId, city, name, category, address, notes, lat, lng,
    textColor, fontSize, fontBold, strokeWidth, iconType, rating, tags, createdBy, createdBy
  ).run();

  // 查询创建后的记录（获取自增 id 和时间戳）
  const row = await c.env.DB.prepare(
    `SELECT * FROM markers WHERE map_id = ? AND city = ? AND name = ? AND lat = ? AND lng = ? ORDER BY id DESC LIMIT 1`
  ).bind(mapId, city, name, lat, lng).first();

  const marker = parseMarkerRow(row as Record<string, unknown>);

  // 记录变更日志
  const timestamp = new Date().toISOString();
  await logChange(c.env.DB, mapId, 'marker', marker.id, 'create', JSON.stringify(marker), timestamp, createdBy);

  return c.json(success(marker, '标记创建成功'), 201);
});

// PATCH /api/maps/:mapId/markers/:markerId — 更新标记（部分更新）
markerRoutes.patch('/:markerId', async (c) => {
  const mapId = c.req.param('mapId')!;
  const markerId = c.req.param('markerId')!;
  const body = await c.req.json().catch(() => ({}));

  // 检查标记是否存在
  const existing = await c.env.DB.prepare(
    `SELECT * FROM markers WHERE id = ? AND map_id = ?`
  ).bind(markerId, mapId).first();
  if (!existing) return c.json(error('标记不存在', 404), 404);

  // 动态构建 UPDATE 语句
  const updates: string[] = [];
  const values: unknown[] = [];

  if (body.name !== undefined) { updates.push('name = ?'); values.push(String(body.name)); }
  if (body.category !== undefined) { updates.push('category = ?'); values.push(String(body.category)); }
  if (body.address !== undefined) { updates.push('address = ?'); values.push(String(body.address)); }
  if (body.notes !== undefined) { updates.push('notes = ?'); values.push(String(body.notes)); }
  if (body.lat !== undefined) { updates.push('lat = ?'); values.push(Number(body.lat)); }
  if (body.lng !== undefined) { updates.push('lng = ?'); values.push(Number(body.lng)); }
  if (body.rating !== undefined) { updates.push('rating = ?'); values.push(Number(body.rating)); }
  if (body.tags !== undefined) {
    updates.push('tags = ?');
    values.push(JSON.stringify(Array.isArray(body.tags) ? body.tags : []));
  }

  // 样式字段（从 style 嵌套对象中提取）
  if (body.style) {
    const s = body.style;
    if (s.text_color !== undefined) { updates.push('text_color = ?'); values.push(String(s.text_color)); }
    if (s.font_size !== undefined) { updates.push('font_size = ?'); values.push(Number(s.font_size)); }
    if (s.font_bold !== undefined) { updates.push('font_bold = ?'); values.push(s.font_bold ? 1 : 0); }
    if (s.stroke_width !== undefined) { updates.push('stroke_width = ?'); values.push(Number(s.stroke_width)); }
    if (s.icon_type !== undefined) { updates.push('icon_type = ?'); values.push(String(s.icon_type)); }
  }

  if (updates.length === 0) return c.json(error('没有需要更新的字段'), 400);

  const updatedBy = String(body.updated_by || '');
  updates.push('updated_by = ?');
  values.push(updatedBy);
  updates.push(`updated_at = datetime('now')`);
  values.push(markerId, mapId);

  await c.env.DB.prepare(
    `UPDATE markers SET ${updates.join(', ')} WHERE id = ? AND map_id = ?`
  ).bind(...values).run();

  // 查询更新后的记录
  const row = await c.env.DB.prepare(
    `SELECT * FROM markers WHERE id = ? AND map_id = ?`
  ).bind(markerId, mapId).first();
  const marker = parseMarkerRow(row as Record<string, unknown>);

  // 记录变更日志
  const timestamp = new Date().toISOString();
  await logChange(c.env.DB, mapId, 'marker', markerId, 'update', JSON.stringify(body), timestamp);

  return c.json(success(marker));
});

// DELETE /api/maps/:mapId/markers/:markerId — 删除标记
markerRoutes.delete('/:markerId', async (c) => {
  const mapId = c.req.param('mapId')!;
  const markerId = c.req.param('markerId')!;

  // 检查标记是否存在
  const existing = await c.env.DB.prepare(
    `SELECT 1 FROM markers WHERE id = ? AND map_id = ?`
  ).bind(markerId, mapId).first();
  if (!existing) return c.json(error('标记不存在', 404), 404);

  // 删除标记
  await c.env.DB.prepare(
    `DELETE FROM markers WHERE id = ? AND map_id = ?`
  ).bind(markerId, mapId).run();

  // 记录变更日志
  const timestamp = new Date().toISOString();
  await logChange(c.env.DB, mapId, 'marker', markerId, 'delete', JSON.stringify({ marker_id: markerId }), timestamp);

  return c.json(success(null, '标记已删除'));
});

// PATCH /api/maps/:mapId/markers/:markerId/move — 拖拽移动标记
markerRoutes.patch('/:markerId/move', async (c) => {
  const mapId = c.req.param('mapId')!;
  const markerId = c.req.param('markerId')!;
  const body = await c.req.json().catch(() => ({}));

  const lat = Number(body.lat);
  const lng = Number(body.lng);

  if (isNaN(lat) || isNaN(lng)) return c.json(error('经纬度无效'), 400);

  // 检查标记是否存在
  const existing = await c.env.DB.prepare(
    `SELECT 1 FROM markers WHERE id = ? AND map_id = ?`
  ).bind(markerId, mapId).first();
  if (!existing) return c.json(error('标记不存在', 404), 404);

  // 更新坐标 + updated_by
  const updatedBy = String(body.updated_by || '');
  await c.env.DB.prepare(
    `UPDATE markers SET lat = ?, lng = ?, updated_by = ?, updated_at = datetime('now') WHERE id = ? AND map_id = ?`
  ).bind(lat, lng, updatedBy, markerId, mapId).run();

  // 记录变更日志（move 动作）
  const timestamp = new Date().toISOString();
  await logChange(c.env.DB, mapId, 'marker', markerId, 'move', JSON.stringify({ lat, lng }), timestamp);

  return c.json(success({ id: markerId, lat, lng }));
});
