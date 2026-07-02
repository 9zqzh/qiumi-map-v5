-- 秋米地图 v5.1 数据库初始化迁移
-- Cloudflare D1 (SQLite) Schema

-- ============================================================
-- 1. maps — 地图空间元信息
-- ============================================================
CREATE TABLE IF NOT EXISTS maps (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  map_id      TEXT    NOT NULL UNIQUE,
  name        TEXT    NOT NULL,
  description TEXT    DEFAULT '',
  settings    TEXT    DEFAULT '{}',
  created_at  TEXT    NOT NULL DEFAULT (datetime('now')),
  updated_at  TEXT    NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_maps_map_id ON maps(map_id);

-- ============================================================
-- 2. cities — 城市列表
-- ============================================================
CREATE TABLE IF NOT EXISTS cities (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  map_id      TEXT    NOT NULL,
  name        TEXT    NOT NULL,
  lat         REAL    NOT NULL,
  lng         REAL    NOT NULL,
  zoom        INTEGER NOT NULL DEFAULT 11,
  cover_emoji TEXT    DEFAULT '',
  sort_order  INTEGER NOT NULL DEFAULT 0,
  created_at  TEXT    NOT NULL DEFAULT (datetime('now')),
  updated_at  TEXT    NOT NULL DEFAULT (datetime('now')),
  UNIQUE(map_id, name)
);
CREATE INDEX IF NOT EXISTS idx_cities_map_id ON cities(map_id);
CREATE UNIQUE INDEX IF NOT EXISTS idx_cities_map_name ON cities(map_id, name);

-- ============================================================
-- 3. markers — 地图标记
-- ============================================================
CREATE TABLE IF NOT EXISTS markers (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  map_id        TEXT    NOT NULL,
  city          TEXT    NOT NULL,
  name          TEXT    NOT NULL,
  category      TEXT    DEFAULT 'uncategorized',
  address       TEXT    DEFAULT '',
  notes         TEXT    DEFAULT '',
  lat           REAL    NOT NULL,
  lng           REAL    NOT NULL,
  text_color    TEXT    DEFAULT '#2C2416',
  font_size     INTEGER DEFAULT 14,
  font_bold     INTEGER DEFAULT 0,
  stroke_width  INTEGER DEFAULT 2,
  icon_type     TEXT    DEFAULT 'pin',
  rating        INTEGER DEFAULT 0,
  tags          TEXT    DEFAULT '[]',
  created_by    TEXT    DEFAULT '',
  updated_by    TEXT    DEFAULT '',
  created_at    TEXT    NOT NULL DEFAULT (datetime('now')),
  updated_at    TEXT    NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_markers_map_id ON markers(map_id);
CREATE INDEX IF NOT EXISTS idx_markers_map_city ON markers(map_id, city);
CREATE INDEX IF NOT EXISTS idx_markers_lat_lng ON markers(lat, lng);

-- ============================================================
-- 4. categories — 自定义分类
-- ============================================================
CREATE TABLE IF NOT EXISTS categories (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  map_id      TEXT    NOT NULL,
  city        TEXT    NOT NULL,
  name        TEXT    NOT NULL,
  emoji       TEXT    DEFAULT '📍',
  color       TEXT    DEFAULT '#B8A99A',
  sort_order  INTEGER NOT NULL DEFAULT 0,
  created_at  TEXT    NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_categories_map_id ON categories(map_id);
CREATE INDEX IF NOT EXISTS idx_categories_map_city ON categories(map_id, city);

-- ============================================================
-- 5. routes — 路线规划
-- ============================================================
CREATE TABLE IF NOT EXISTS routes (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  map_id        TEXT    NOT NULL,
  city          TEXT    NOT NULL,
  name          TEXT    NOT NULL,
  travel_mode   TEXT    NOT NULL DEFAULT 'driving',
  waypoints     TEXT    NOT NULL DEFAULT '[]',
  polyline      TEXT    DEFAULT '',
  distance      INTEGER DEFAULT 0,
  duration      INTEGER DEFAULT 0,
  created_by    TEXT    DEFAULT '',
  created_at    TEXT    NOT NULL DEFAULT (datetime('now')),
  updated_at    TEXT    NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_routes_map_id ON routes(map_id);
CREATE INDEX IF NOT EXISTS idx_routes_map_city ON routes(map_id, city);

-- ============================================================
-- 6. presence — 在线状态（Cron 定时清理）
-- ============================================================
CREATE TABLE IF NOT EXISTS presence (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  map_id       TEXT    NOT NULL,
  nickname     TEXT    NOT NULL,
  city         TEXT    DEFAULT '',
  last_active  TEXT    NOT NULL DEFAULT (datetime('now')),
  created_at   TEXT    NOT NULL DEFAULT (datetime('now')),
  UNIQUE(map_id, nickname)
);
CREATE INDEX IF NOT EXISTS idx_presence_map_id ON presence(map_id);
CREATE INDEX IF NOT EXISTS idx_presence_last_active ON presence(last_active);

-- ============================================================
-- 7. changes — 变更日志（轮询同步核心）
-- ============================================================
CREATE TABLE IF NOT EXISTS changes (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  map_id      TEXT    NOT NULL,
  entity      TEXT    NOT NULL,
  entity_id   TEXT    NOT NULL,
  action      TEXT    NOT NULL,
  data        TEXT    DEFAULT '{}',
  timestamp   TEXT    NOT NULL DEFAULT (datetime('now')),
  created_by  TEXT    DEFAULT ''
);
CREATE INDEX IF NOT EXISTS idx_changes_map_id ON changes(map_id);
CREATE INDEX IF NOT EXISTS idx_changes_map_ts ON changes(map_id, timestamp);
