// 秋米地图 v5.1 — 离线操作类型定义
// 规范 §9.9 — F9 离线编辑

export type OfflineOperationType = 'create' | 'update' | 'delete' | 'move';
export type OfflineEntity = 'marker' | 'category' | 'city' | 'route';

/**
 * 离线操作队列条目（spec §9.9）
 * 网络断开时，所有写操作存入 IndexedDB 队列
 */
export interface OfflineOperation {
  /** 唯一 ID（genTempId 生成） */
  id: string;
  /** 操作类型 */
  type: OfflineOperationType;
  /** 实体类型 */
  entity: OfflineEntity;
  /** 操作数据（含 mapId、entityId、body 等） */
  data: OfflineOperationData;
  /** 时间戳（毫秒） */
  timestamp: number;
}

/**
 * 离线操作数据载荷
 * - create: { mapId, body } — 创建实体，body 为请求体
 * - update: { mapId, entityId, body } — 更新实体
 * - delete: { mapId, entityId } — 删除实体
 * - move:   { mapId, entityId, body } — 移动标记
 */
export interface OfflineOperationData {
  mapId: string;
  entityId?: string;
  body?: unknown;
}

/**
 * 导出数据格式（spec §9.8）
 */
export interface ExportData {
  version: string;
  map_id: string;
  exported_at: string;
  cities: unknown[];
  categories: unknown[];
  markers: unknown[];
  routes: unknown[];
}
