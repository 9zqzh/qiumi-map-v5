// worker/src/utils/db.ts
// D1 数据库工具函数

/**
 * 向 changes 表写入变更日志
 */
export async function logChange(
  db: D1Database,
  mapId: string,
  entity: string,
  entityId: string,
  action: string,
  data: string,
  timestamp: string,
  createdBy: string = ''
): Promise<void> {
  await db.prepare(
    `INSERT INTO changes (map_id, entity, entity_id, action, data, timestamp, created_by)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).bind(mapId, entity, entityId, action, data, timestamp, createdBy).run();
}

/**
 * 将 marker 行解析为前端期望的格式（含 style 对象和 tags 数组）
 */
export function parseMarkerRow(row: Record<string, unknown>) {
  return {
    id: String(row.id),
    map_id: row.map_id,
    city: row.city,
    name: row.name,
    category: row.category,
    address: row.address,
    notes: row.notes,
    lat: row.lat,
    lng: row.lng,
    style: {
      text_color: row.text_color,
      font_size: row.font_size,
      font_bold: row.font_bold === 1,
      stroke_width: row.stroke_width,
      icon_type: row.icon_type,
    },
    rating: row.rating,
    tags: JSON.parse((row.tags as string) || '[]'),
    created_by: row.created_by,
    updated_by: row.updated_by,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

/**
 * 统一成功响应
 */
export function success<T>(data: T, message: string = '') {
  return { code: 0, data, message };
}

/**
 * 统一错误响应
 */
export function error(message: string, code: number = 400) {
  return { code, data: null, message };
}
