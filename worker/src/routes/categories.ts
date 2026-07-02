// worker/src/routes/categories.ts
// 分类 API 路由 — Phase 3 实现

import { Hono } from 'hono';
import type { Env } from '../index';
import { logChange, success, error } from '../utils/db';

export const categoryRoutes = new Hono<{ Bindings: Env }>();

// POST /api/maps/:mapId/categories — 创建分类
categoryRoutes.post('/', async (c) => {
  const mapId = c.req.param('mapId')!;
  const body = await c.req.json().catch(() => ({}));

  const city = String(body.city || '').trim();
  const name = String(body.name || '').trim();
  const emoji = String(body.emoji || '📍');
  const color = String(body.color || '#B8A99A');

  if (!city) return c.json(error('城市不能为空'), 400);
  if (!name) return c.json(error('分类名称不能为空'), 400);

  // 检查地图是否存在
  const mapExists = await c.env.DB.prepare(
    `SELECT 1 FROM maps WHERE map_id = ?`
  ).bind(mapId).first();
  if (!mapExists) return c.json(error('地图空间不存在', 404), 404);

  // 检查分类是否已存在（同城市同名）
  const existing = await c.env.DB.prepare(
    `SELECT 1 FROM categories WHERE map_id = ? AND city = ? AND name = ?`
  ).bind(mapId, city, name).first();
  if (existing) return c.json(error('分类已存在', 409), 409);

  // 获取 sort_order
  const maxOrder = await c.env.DB.prepare(
    `SELECT COALESCE(MAX(sort_order), -1) + 1 as next_order FROM categories WHERE map_id = ? AND city = ?`
  ).bind(mapId, city).first();
  const sortOrder = Number(maxOrder?.next_order ?? 0);

  // 插入分类
  await c.env.DB.prepare(
    `INSERT INTO categories (map_id, city, name, emoji, color, sort_order)
     VALUES (?, ?, ?, ?, ?, ?)`
  ).bind(mapId, city, name, emoji, color, sortOrder).run();

  // 查询创建后的记录
  const row = await c.env.DB.prepare(
    `SELECT id, map_id, city, name, emoji, color, sort_order, created_at FROM categories
     WHERE map_id = ? AND city = ? AND name = ?`
  ).bind(mapId, city, name).first();

  const category = {
    id: String(row?.id ?? ''),
    map_id: mapId,
    city,
    name,
    emoji,
    color,
    sort_order: sortOrder,
    created_at: String(row?.created_at ?? ''),
  };

  // 记录变更日志
  const timestamp = new Date().toISOString();
  await logChange(c.env.DB, mapId, 'category', category.id, 'create', JSON.stringify(category), timestamp);

  return c.json(success(category, '分类创建成功'), 201);
});

// PATCH /api/maps/:mapId/categories/:categoryId — 更新分类
categoryRoutes.patch('/:categoryId', async (c) => {
  const mapId = c.req.param('mapId')!;
  const categoryId = c.req.param('categoryId')!;
  const body = await c.req.json().catch(() => ({}));

  // 检查分类是否存在
  const existing = await c.env.DB.prepare(
    `SELECT id FROM categories WHERE id = ? AND map_id = ?`
  ).bind(categoryId, mapId).first();
  if (!existing) return c.json(error('分类不存在', 404), 404);

  const updates: string[] = [];
  const values: unknown[] = [];

  if (body.name !== undefined) { updates.push('name = ?'); values.push(String(body.name)); }
  if (body.emoji !== undefined) { updates.push('emoji = ?'); values.push(String(body.emoji)); }
  if (body.color !== undefined) { updates.push('color = ?'); values.push(String(body.color)); }
  if (body.sort_order !== undefined) { updates.push('sort_order = ?'); values.push(Number(body.sort_order)); }

  if (updates.length === 0) return c.json(error('没有需要更新的字段'), 400);

  values.push(categoryId, mapId);

  await c.env.DB.prepare(
    `UPDATE categories SET ${updates.join(', ')} WHERE id = ? AND map_id = ?`
  ).bind(...values).run();

  // 查询更新后的记录
  const row = await c.env.DB.prepare(
    `SELECT id, map_id, city, name, emoji, color, sort_order, created_at FROM categories
     WHERE id = ? AND map_id = ?`
  ).bind(categoryId, mapId).first();

  const category = {
    id: String(row?.id ?? categoryId),
    map_id: mapId,
    city: String(row?.city ?? ''),
    name: String(row?.name ?? ''),
    emoji: String(row?.emoji ?? '📍'),
    color: String(row?.color ?? '#B8A99A'),
    sort_order: Number(row?.sort_order ?? 0),
    created_at: String(row?.created_at ?? ''),
  };

  // 记录变更日志
  const timestamp = new Date().toISOString();
  await logChange(c.env.DB, mapId, 'category', categoryId, 'update', JSON.stringify(body), timestamp);

  return c.json(success(category));
});

// DELETE /api/maps/:mapId/categories/:categoryId — 删除分类
categoryRoutes.delete('/:categoryId', async (c) => {
  const mapId = c.req.param('mapId')!;
  const categoryId = c.req.param('categoryId')!;

  // 检查分类是否存在
  const existing = await c.env.DB.prepare(
    `SELECT id, city, name FROM categories WHERE id = ? AND map_id = ?`
  ).bind(categoryId, mapId).first();
  if (!existing) return c.json(error('分类不存在', 404), 404);

  // 原子级删除分类 + 将该分类下的标记重分配为 uncategorized（spec §5.6 要求批量操作）
  await c.env.DB.batch([
    c.env.DB.prepare(
      `DELETE FROM categories WHERE id = ? AND map_id = ?`
    ).bind(categoryId, mapId),
    c.env.DB.prepare(
      `UPDATE markers SET category = 'uncategorized' WHERE map_id = ? AND category = ?`
    ).bind(mapId, categoryId),
  ]);

  // 记录变更日志
  const timestamp = new Date().toISOString();
  await logChange(c.env.DB, mapId, 'category', categoryId, 'delete', JSON.stringify({ category_id: categoryId }), timestamp);

  return c.json(success(null, '分类已删除'));
});
