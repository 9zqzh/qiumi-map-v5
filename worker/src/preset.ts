// worker/src/preset.ts
// 预设城市和分类数据

export interface PresetCity {
  name: string;
  lat: number;
  lng: number;
  zoom: number;
  cover_emoji: string;
}

export interface PresetCategory {
  name: string;
  emoji: string;
  color: string;
}

export const PRESET_CITIES: PresetCity[] = [
  { name: '北京', lat: 39.9042, lng: 116.4074, zoom: 11, cover_emoji: '🏛️' },
  { name: '上海', lat: 31.2304, lng: 121.4737, zoom: 11, cover_emoji: '🌃' },
  { name: '广州', lat: 23.1291, lng: 113.2644, zoom: 11, cover_emoji: '🌺' },
  { name: '深圳', lat: 22.5431, lng: 114.0579, zoom: 11, cover_emoji: '🚀' },
  { name: '成都', lat: 30.5728, lng: 104.0668, zoom: 11, cover_emoji: '🐼' },
  { name: '杭州', lat: 30.2741, lng: 120.1551, zoom: 11, cover_emoji: '🍵' },
];

export const PRESET_CATEGORIES: PresetCategory[] = [
  { name: '美食', emoji: '🍜', color: '#CC7540' },
  { name: '景点', emoji: '🏔️', color: '#7C9A6B' },
  { name: '住宿', emoji: '🏨', color: '#7BA8C0' },
  { name: '购物', emoji: '🛍️', color: '#E8A838' },
  { name: '交通', emoji: '🚇', color: '#8B5E3C' },
  { name: '活动体验', emoji: '🎯', color: '#D4644A' },
  { name: '夜生活', emoji: '🌙', color: '#6B8A5F' },
  { name: '其他', emoji: '📍', color: '#B8A99A' },
];

/**
 * 为新地图空间初始化预设数据
 */
export async function initPresetData(db: D1Database, mapId: string): Promise<void> {
  // 插入预设城市
  for (let i = 0; i < PRESET_CITIES.length; i++) {
    const c = PRESET_CITIES[i];
    await db.prepare(
      `INSERT INTO cities (map_id, name, lat, lng, zoom, cover_emoji, sort_order)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    ).bind(mapId, c.name, c.lat, c.lng, c.zoom, c.cover_emoji, i).run();
  }

  // 为每个预设城市插入预设分类
  for (const city of PRESET_CITIES) {
    for (let j = 0; j < PRESET_CATEGORIES.length; j++) {
      const cat = PRESET_CATEGORIES[j];
      await db.prepare(
        `INSERT INTO categories (map_id, city, name, emoji, color, sort_order)
         VALUES (?, ?, ?, ?, ?, ?)`
      ).bind(mapId, city.name, cat.name, cat.emoji, cat.color, j).run();
    }
  }
}
