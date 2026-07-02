// worker/src/routes/sync.ts
// 轮询同步 API 路由 — Phase 6 实现
// 规范 §6.2 — GET /changes 轮询端点 + POST /heartbeat 心跳端点
// 规范 §6.3 — 变更事件定义
// 规范 §6.6 — 丢包与补偿（has_more 机制）

import { Hono } from 'hono';
import type { Env } from '../index';
import { success, error } from '../utils/db';

export const syncRoutes = new Hono<{ Bindings: Env }>();

// GET /changes — 轮询变更（spec §6.2）
// 返回自指定时间戳以来的所有变更 + 在线用户列表
syncRoutes.get('/changes', async (c) => {
  const mapId = c.req.param('mapId')!;
  const since = c.req.query('since') || '1970-01-01T00:00:00Z';
  const limit = Math.min(parseInt(c.req.query('limit') || '100'), 200);

  // 查询变更记录（spec §6.2: 按 timestamp ASC 排序，利用索引避免全表扫描）
  const result = await c.env.DB.prepare(
    `SELECT * FROM changes WHERE map_id = ? AND timestamp > ? ORDER BY timestamp ASC LIMIT ?`
  ).bind(mapId, since, limit).all();

  // 查询在线用户（spec §6.2: presence 表中 2 分钟内有活动的记录）
  const presenceResult = await c.env.DB.prepare(
    `SELECT nickname, city FROM presence WHERE map_id = ? AND last_active > datetime('now', '-2 minutes')`
  ).bind(mapId).all();

  const serverTime = new Date().toISOString();

  // 解析变更记录中的 data JSON 字符串
  const changes = (result.results ?? []).map((r: Record<string, unknown>) => ({
    id: Number(r.id),
    map_id: String(r.map_id),
    entity: String(r.entity),
    entity_id: String(r.entity_id),
    action: String(r.action),
    data: JSON.parse((r.data as string) || '{}'),
    timestamp: String(r.timestamp),
    created_by: String(r.created_by || ''),
  }));

  return c.json(success({
    changes,
    server_time: serverTime,
    online_users: (presenceResult.results ?? []).map((r: Record<string, unknown>) => ({
      nickname: String(r.nickname),
      city: String(r.city || ''),
    })),
    has_more: changes.length === limit, // spec §6.6: has_more 机制
  }));
});

// POST /heartbeat — 心跳（spec §6.2）
// 更新 presence 表，记录用户在线状态
syncRoutes.post('/heartbeat', async (c) => {
  const mapId = c.req.param('mapId')!;
  const body = await c.req.json().catch(() => ({}));

  const nickname = String(body.nickname || '').trim();
  if (!nickname) return c.json(error('昵称不能为空'), 400);

  const city = String(body.city || '');
  const now = new Date().toISOString();

  // Upsert presence 记录（spec §6.2: ON CONFLICT 更新 city 和 last_active）
  await c.env.DB.prepare(
    `INSERT INTO presence (map_id, nickname, city, last_active, created_at)
     VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(map_id, nickname) DO UPDATE SET city = excluded.city, last_active = excluded.last_active`
  ).bind(mapId, nickname, city, now, now).run();

  return c.json(success({ server_time: now }));
});

// GET /export — 导出完整数据（spec §9.8: JSON 导出）
syncRoutes.get('/export', async (c) => {
  const mapId = c.req.param('mapId')!;

  const [citiesResult, categoriesResult, markersResult, routesResult] = await Promise.all([
    c.env.DB.prepare(`SELECT * FROM cities WHERE map_id = ? ORDER BY sort_order`).bind(mapId).all(),
    c.env.DB.prepare(`SELECT * FROM categories WHERE map_id = ? ORDER BY city, sort_order`).bind(mapId).all(),
    c.env.DB.prepare(`SELECT * FROM markers WHERE map_id = ? ORDER BY city, created_at`).bind(mapId).all(),
    c.env.DB.prepare(`SELECT * FROM routes WHERE map_id = ? ORDER BY city, created_at`).bind(mapId).all(),
  ]);

  const exportData = {
    version: '5.1',
    map_id: mapId,
    exported_at: new Date().toISOString(),
    cities: (citiesResult.results ?? []).map((r: Record<string, unknown>) => ({
      name: r.name, lat: Number(r.lat), lng: Number(r.lng),
      zoom: Number(r.zoom), cover_emoji: r.cover_emoji, sort_order: Number(r.sort_order),
    })),
    categories: (categoriesResult.results ?? []).map((r: Record<string, unknown>) => ({
      city: r.city, name: r.name, emoji: r.emoji, color: r.color, sort_order: Number(r.sort_order),
    })),
    markers: (markersResult.results ?? []).map((r: Record<string, unknown>) => ({
      city: r.city, name: r.name, category: r.category, address: r.address, notes: r.notes,
      lat: Number(r.lat), lng: Number(r.lng),
      style: {
        text_color: r.text_color, font_size: Number(r.font_size),
        font_bold: r.font_bold === 1, stroke_width: Number(r.stroke_width), icon_type: r.icon_type,
      },
      rating: Number(r.rating), tags: JSON.parse((r.tags as string) || '[]'),
      created_by: r.created_by, updated_by: r.updated_by,
    })),
    routes: (routesResult.results ?? []).map((r: Record<string, unknown>) => ({
      city: r.city, name: r.name, travel_mode: r.travel_mode,
      waypoints: JSON.parse((r.waypoints as string) || '[]'),
      polyline: r.polyline, distance: Number(r.distance), duration: Number(r.duration),
      created_by: r.created_by,
    })),
  };

  return c.json(success(exportData, '导出成功'));
});

// POST /import — 导入 JSON 数据（spec §9.8: 批量 INSERT + 变更日志）
syncRoutes.post('/import', async (c) => {
  const mapId = c.req.param('mapId')!;
  const body = await c.req.json().catch(() => null);
  if (!body || typeof body !== 'object') {
    return c.json(error('数据格式无效'), 400);
  }

  const cities = Array.isArray(body.cities) ? body.cities : [];
  const categories = Array.isArray(body.categories) ? body.categories : [];
  const markers = Array.isArray(body.markers) ? body.markers : [];
  const routes = Array.isArray(body.routes) ? body.routes : [];
  const timestamp = new Date().toISOString();

  const insertStmts: D1PreparedStatement[] = [];

  // Cities — INSERT OR IGNORE 处理 UNIQUE(map_id, name) 冲突
  for (const city of cities) {
    insertStmts.push(c.env.DB.prepare(
      `INSERT OR IGNORE INTO cities (map_id, name, lat, lng, zoom, cover_emoji, sort_order, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).bind(mapId, String(city.name), Number(city.lat), Number(city.lng),
      Number(city.zoom || 11), String(city.cover_emoji || ''), Number(city.sort_order || 0), timestamp, timestamp));
  }

  // Categories
  for (const cat of categories) {
    insertStmts.push(c.env.DB.prepare(
      `INSERT INTO categories (map_id, city, name, emoji, color, sort_order, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    ).bind(mapId, String(cat.city), String(cat.name), String(cat.emoji || '📍'),
      String(cat.color || '#B8A99A'), Number(cat.sort_order || 0), timestamp));
  }

  // Markers — 将 style 对象拆平为独立列
  for (const m of markers) {
    const style = (m.style && typeof m.style === 'object') ? m.style as Record<string, unknown> : {};
    insertStmts.push(c.env.DB.prepare(
      `INSERT INTO markers (map_id, city, name, category, address, notes, lat, lng,
        text_color, font_size, font_bold, stroke_width, icon_type, rating, tags, created_by, updated_by, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).bind(mapId, String(m.city), String(m.name || ''), String(m.category || 'uncategorized'),
      String(m.address || ''), String(m.notes || ''), Number(m.lat), Number(m.lng),
      String(style.text_color || '#2C2416'), Number(style.font_size || 14),
      style.font_bold ? 1 : 0, Number(style.stroke_width || 2), String(style.icon_type || 'pin'),
      Number(m.rating || 0), JSON.stringify(Array.isArray(m.tags) ? m.tags : []),
      String(m.created_by || ''), String(m.updated_by || ''), timestamp, timestamp));
  }

  // Routes
  for (const r of routes) {
    insertStmts.push(c.env.DB.prepare(
      `INSERT INTO routes (map_id, city, name, travel_mode, waypoints, polyline, distance, duration, created_by, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).bind(mapId, String(r.city), String(r.name || ''), String(r.travel_mode || 'driving'),
      JSON.stringify(Array.isArray(r.waypoints) ? r.waypoints : []), String(r.polyline || ''),
      Number(r.distance || 0), Number(r.duration || 0), String(r.created_by || ''), timestamp, timestamp));
  }

  if (insertStmts.length > 0) {
    await c.env.DB.batch(insertStmts);
  }

  // spec §9.8: 向 changes 表写入导入变更记录，其他客户端下次轮询时获取
  // 查询刚插入的记录（created_at == timestamp）获取新 ID
  const [newCities, newCats, newMarkers, newRoutes] = await Promise.all([
    c.env.DB.prepare(`SELECT id, name, lat, lng, zoom, cover_emoji, sort_order FROM cities WHERE map_id = ? AND created_at = ?`).bind(mapId, timestamp).all(),
    c.env.DB.prepare(`SELECT id, city, name, emoji, color, sort_order FROM categories WHERE map_id = ? AND created_at = ?`).bind(mapId, timestamp).all(),
    c.env.DB.prepare(`SELECT id, city, name, category, address, notes, lat, lng, text_color, font_size, font_bold, stroke_width, icon_type, rating, tags, created_by, updated_by FROM markers WHERE map_id = ? AND created_at = ?`).bind(mapId, timestamp).all(),
    c.env.DB.prepare(`SELECT id, city, name, travel_mode, waypoints, polyline, distance, duration, created_by FROM routes WHERE map_id = ? AND created_at = ?`).bind(mapId, timestamp).all(),
  ]);

  const changeStmts: D1PreparedStatement[] = [];

  for (const row of newCities.results) {
    const r = row as Record<string, unknown>;
    const data = JSON.stringify({ id: String(r.id), map_id: mapId, name: r.name, lat: Number(r.lat), lng: Number(r.lng), zoom: Number(r.zoom || 11), cover_emoji: r.cover_emoji || '', sort_order: Number(r.sort_order || 0), created_at: timestamp, updated_at: timestamp });
    changeStmts.push(c.env.DB.prepare(
      `INSERT INTO changes (map_id, entity, entity_id, action, data, timestamp, created_by) VALUES (?, 'city', ?, 'create', ?, ?, 'import')`
    ).bind(mapId, String(r.id), data, timestamp));
  }

  for (const row of newCats.results) {
    const r = row as Record<string, unknown>;
    const data = JSON.stringify({ id: String(r.id), map_id: mapId, city: r.city, name: r.name, emoji: r.emoji || '📍', color: r.color || '#B8A99A', sort_order: Number(r.sort_order || 0), created_at: timestamp });
    changeStmts.push(c.env.DB.prepare(
      `INSERT INTO changes (map_id, entity, entity_id, action, data, timestamp, created_by) VALUES (?, 'category', ?, 'create', ?, ?, 'import')`
    ).bind(mapId, String(r.id), data, timestamp));
  }

  for (const row of newMarkers.results) {
    const r = row as Record<string, unknown>;
    const data = JSON.stringify({
      id: String(r.id), map_id: mapId, city: r.city, name: r.name, category: r.category,
      address: r.address, notes: r.notes, lat: Number(r.lat), lng: Number(r.lng),
      style: { text_color: r.text_color, font_size: Number(r.font_size), font_bold: r.font_bold === 1, stroke_width: Number(r.stroke_width), icon_type: r.icon_type },
      rating: Number(r.rating), tags: JSON.parse((r.tags as string) || '[]'),
      created_by: r.created_by || '', updated_by: r.updated_by || '', created_at: timestamp, updated_at: timestamp,
    });
    changeStmts.push(c.env.DB.prepare(
      `INSERT INTO changes (map_id, entity, entity_id, action, data, timestamp, created_by) VALUES (?, 'marker', ?, 'create', ?, ?, 'import')`
    ).bind(mapId, String(r.id), data, timestamp));
  }

  for (const row of newRoutes.results) {
    const r = row as Record<string, unknown>;
    const data = JSON.stringify({
      id: String(r.id), map_id: mapId, city: r.city, name: r.name, travel_mode: r.travel_mode,
      waypoints: JSON.parse((r.waypoints as string) || '[]'), polyline: r.polyline || '',
      distance: Number(r.distance), duration: Number(r.duration),
      created_by: r.created_by || '', created_at: timestamp, updated_at: timestamp,
    });
    changeStmts.push(c.env.DB.prepare(
      `INSERT INTO changes (map_id, entity, entity_id, action, data, timestamp, created_by) VALUES (?, 'route', ?, 'create', ?, ?, 'import')`
    ).bind(mapId, String(r.id), data, timestamp));
  }

  if (changeStmts.length > 0) {
    await c.env.DB.batch(changeStmts);
  }

  return c.json(success({
    imported: {
      cities: newCities.results.length,
      categories: newCats.results.length,
      markers: newMarkers.results.length,
      routes: newRoutes.results.length,
    },
  }, '导入成功'));
});

// GET /share-code — 生成分享码（spec §9.8: Base64 编码精简数据）
syncRoutes.get('/share-code', async (c) => {
  const mapId = c.req.param('mapId')!;

  const [citiesResult, categoriesResult, markersResult, routesResult] = await Promise.all([
    c.env.DB.prepare(`SELECT * FROM cities WHERE map_id = ? ORDER BY sort_order`).bind(mapId).all(),
    c.env.DB.prepare(`SELECT * FROM categories WHERE map_id = ? ORDER BY city, sort_order`).bind(mapId).all(),
    c.env.DB.prepare(`SELECT * FROM markers WHERE map_id = ? ORDER BY city, created_at`).bind(mapId).all(),
    c.env.DB.prepare(`SELECT * FROM routes WHERE map_id = ? ORDER BY city, created_at`).bind(mapId).all(),
  ]);

  const data = {
    version: '5.1',
    cities: (citiesResult.results ?? []).map((r: Record<string, unknown>) => ({
      name: r.name, lat: Number(r.lat), lng: Number(r.lng),
      zoom: Number(r.zoom), cover_emoji: r.cover_emoji, sort_order: Number(r.sort_order),
    })),
    categories: (categoriesResult.results ?? []).map((r: Record<string, unknown>) => ({
      city: r.city, name: r.name, emoji: r.emoji, color: r.color, sort_order: Number(r.sort_order),
    })),
    markers: (markersResult.results ?? []).map((r: Record<string, unknown>) => ({
      city: r.city, name: r.name, category: r.category, address: r.address, notes: r.notes,
      lat: Number(r.lat), lng: Number(r.lng),
      style: { text_color: r.text_color, font_size: Number(r.font_size), font_bold: r.font_bold === 1, stroke_width: Number(r.stroke_width), icon_type: r.icon_type },
      rating: Number(r.rating), tags: JSON.parse((r.tags as string) || '[]'),
      created_by: r.created_by, updated_by: r.updated_by,
    })),
    routes: (routesResult.results ?? []).map((r: Record<string, unknown>) => ({
      city: r.city, name: r.name, travel_mode: r.travel_mode,
      waypoints: JSON.parse((r.waypoints as string) || '[]'),
      polyline: r.polyline, distance: Number(r.distance), duration: Number(r.duration),
      created_by: r.created_by,
    })),
  };

  // spec §9.8: btoa(unescape(encodeURIComponent(JSON.stringify(data))))
  const jsonStr = JSON.stringify(data);
  const code = btoa(unescape(encodeURIComponent(jsonStr)));

  return c.json(success({ code }, '分享码生成成功'));
});

// POST /import-code — 通过分享码导入（spec §9.8: 解码 + 批量导入）
syncRoutes.post('/import-code', async (c) => {
  const mapId = c.req.param('mapId')!;
  const body = await c.req.json().catch(() => null);
  if (!body || !body.code) {
    return c.json(error('分享码不能为空'), 400);
  }

  let data: unknown;
  try {
    // spec §9.8: decodeURIComponent(escape(atob(code)))
    const jsonStr = decodeURIComponent(escape(atob(String(body.code))));
    data = JSON.parse(jsonStr);
  } catch {
    return c.json(error('分享码格式无效'), 400);
  }

  if (!data || typeof data !== 'object') {
    return c.json(error('分享码数据无效'), 400);
  }

  // 复用 import 逻辑：将解码后的数据传入相同的处理流程
  const parsed = data as {
    cities?: unknown[]; categories?: unknown[]; markers?: unknown[]; routes?: unknown[];
  };

  const timestamp = new Date().toISOString();
  const insertStmts: D1PreparedStatement[] = [];

  for (const city of parsed.cities ?? []) {
    const ct = city as Record<string, unknown>;
    insertStmts.push(c.env.DB.prepare(
      `INSERT OR IGNORE INTO cities (map_id, name, lat, lng, zoom, cover_emoji, sort_order, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).bind(mapId, String(ct.name), Number(ct.lat), Number(ct.lng),
      Number(ct.zoom || 11), String(ct.cover_emoji || ''), Number(ct.sort_order || 0), timestamp, timestamp));
  }

  for (const cat of parsed.categories ?? []) {
    const ca = cat as Record<string, unknown>;
    insertStmts.push(c.env.DB.prepare(
      `INSERT INTO categories (map_id, city, name, emoji, color, sort_order, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    ).bind(mapId, String(ca.city), String(ca.name), String(ca.emoji || '📍'),
      String(ca.color || '#B8A99A'), Number(ca.sort_order || 0), timestamp));
  }

  for (const m of parsed.markers ?? []) {
    const mk = m as Record<string, unknown>;
    const style = (mk.style && typeof mk.style === 'object') ? mk.style as Record<string, unknown> : {};
    insertStmts.push(c.env.DB.prepare(
      `INSERT INTO markers (map_id, city, name, category, address, notes, lat, lng,
        text_color, font_size, font_bold, stroke_width, icon_type, rating, tags, created_by, updated_by, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).bind(mapId, String(mk.city), String(mk.name || ''), String(mk.category || 'uncategorized'),
      String(mk.address || ''), String(mk.notes || ''), Number(mk.lat), Number(mk.lng),
      String(style.text_color || '#2C2416'), Number(style.font_size || 14),
      style.font_bold ? 1 : 0, Number(style.stroke_width || 2), String(style.icon_type || 'pin'),
      Number(mk.rating || 0), JSON.stringify(Array.isArray(mk.tags) ? mk.tags : []),
      String(mk.created_by || ''), String(mk.updated_by || ''), timestamp, timestamp));
  }

  for (const r of parsed.routes ?? []) {
    const rt = r as Record<string, unknown>;
    insertStmts.push(c.env.DB.prepare(
      `INSERT INTO routes (map_id, city, name, travel_mode, waypoints, polyline, distance, duration, created_by, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).bind(mapId, String(rt.city), String(rt.name || ''), String(rt.travel_mode || 'driving'),
      JSON.stringify(Array.isArray(rt.waypoints) ? rt.waypoints : []), String(rt.polyline || ''),
      Number(rt.distance || 0), Number(rt.duration || 0), String(rt.created_by || ''), timestamp, timestamp));
  }

  if (insertStmts.length > 0) {
    await c.env.DB.batch(insertStmts);
  }

  // 记录变更日志（同 import 逻辑）
  const [newCities, newCats, newMarkers, newRoutes] = await Promise.all([
    c.env.DB.prepare(`SELECT id, name, lat, lng, zoom, cover_emoji, sort_order FROM cities WHERE map_id = ? AND created_at = ?`).bind(mapId, timestamp).all(),
    c.env.DB.prepare(`SELECT id, city, name, emoji, color, sort_order FROM categories WHERE map_id = ? AND created_at = ?`).bind(mapId, timestamp).all(),
    c.env.DB.prepare(`SELECT id, city, name, category, address, notes, lat, lng, text_color, font_size, font_bold, stroke_width, icon_type, rating, tags, created_by, updated_by FROM markers WHERE map_id = ? AND created_at = ?`).bind(mapId, timestamp).all(),
    c.env.DB.prepare(`SELECT id, city, name, travel_mode, waypoints, polyline, distance, duration, created_by FROM routes WHERE map_id = ? AND created_at = ?`).bind(mapId, timestamp).all(),
  ]);

  const changeStmts: D1PreparedStatement[] = [];

  for (const row of newCities.results) {
    const r = row as Record<string, unknown>;
    changeStmts.push(c.env.DB.prepare(
      `INSERT INTO changes (map_id, entity, entity_id, action, data, timestamp, created_by) VALUES (?, 'city', ?, 'create', ?, ?, 'import-code')`
    ).bind(mapId, String(r.id), JSON.stringify({ id: String(r.id), map_id: mapId, name: r.name, lat: Number(r.lat), lng: Number(r.lng), zoom: Number(r.zoom || 11), cover_emoji: r.cover_emoji || '', sort_order: Number(r.sort_order || 0), created_at: timestamp, updated_at: timestamp }), timestamp));
  }

  for (const row of newCats.results) {
    const r = row as Record<string, unknown>;
    changeStmts.push(c.env.DB.prepare(
      `INSERT INTO changes (map_id, entity, entity_id, action, data, timestamp, created_by) VALUES (?, 'category', ?, 'create', ?, ?, 'import-code')`
    ).bind(mapId, String(r.id), JSON.stringify({ id: String(r.id), map_id: mapId, city: r.city, name: r.name, emoji: r.emoji || '📍', color: r.color || '#B8A99A', sort_order: Number(r.sort_order || 0), created_at: timestamp }), timestamp));
  }

  for (const row of newMarkers.results) {
    const r = row as Record<string, unknown>;
    const data = JSON.stringify({
      id: String(r.id), map_id: mapId, city: r.city, name: r.name, category: r.category,
      address: r.address, notes: r.notes, lat: Number(r.lat), lng: Number(r.lng),
      style: { text_color: r.text_color, font_size: Number(r.font_size), font_bold: r.font_bold === 1, stroke_width: Number(r.stroke_width), icon_type: r.icon_type },
      rating: Number(r.rating), tags: JSON.parse((r.tags as string) || '[]'),
      created_by: r.created_by || '', updated_by: r.updated_by || '', created_at: timestamp, updated_at: timestamp,
    });
    changeStmts.push(c.env.DB.prepare(
      `INSERT INTO changes (map_id, entity, entity_id, action, data, timestamp, created_by) VALUES (?, 'marker', ?, 'create', ?, ?, 'import-code')`
    ).bind(mapId, String(r.id), data, timestamp));
  }

  for (const row of newRoutes.results) {
    const r = row as Record<string, unknown>;
    changeStmts.push(c.env.DB.prepare(
      `INSERT INTO changes (map_id, entity, entity_id, action, data, timestamp, created_by) VALUES (?, 'route', ?, 'create', ?, ?, 'import-code')`
    ).bind(mapId, String(r.id), JSON.stringify({
      id: String(r.id), map_id: mapId, city: r.city, name: r.name, travel_mode: r.travel_mode,
      waypoints: JSON.parse((r.waypoints as string) || '[]'), polyline: r.polyline || '',
      distance: Number(r.distance), duration: Number(r.duration),
      created_by: r.created_by || '', created_at: timestamp, updated_at: timestamp,
    }), timestamp));
  }

  if (changeStmts.length > 0) {
    await c.env.DB.batch(changeStmts);
  }

  return c.json(success({
    imported: {
      cities: newCities.results.length,
      categories: newCats.results.length,
      markers: newMarkers.results.length,
      routes: newRoutes.results.length,
    },
  }, '分享码导入成功'));
});
