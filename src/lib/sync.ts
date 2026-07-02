// 秋米地图 v5.1 — SyncClient 轮询同步客户端
// 规范 §6.4 — 客户端轮询逻辑
// 规范 §6.3 — 变更事件定义与 Store 更新
// 规范 §6.6 — 丢包与补偿（has_more 立即再拉取）
// 规范 §9.6 — 冲突处理 Last-Write-Wins + 防止编辑冲突 UI 提示
// 规范 §12.2 — 页面不可见时降低轮询频率至 30 秒

import { SyncApi } from './api';
import type { ChangeRecord } from '../types/sync';
import { useCollabStore } from '../stores/useCollabStore';
import { useMarkerStore } from '../stores/useMarkerStore';
import { useCityStore } from '../stores/useCityStore';
import { useRouteStore } from '../stores/useRouteStore';
import { useMapStore } from '../stores/useMapStore';
import type { Marker } from '../types/marker';
import type { City } from '../types/city';
import type { Category } from '../types/category';
import type { Route } from '../types/route';

const POLL_INTERVAL = 5000;       // spec §6.4: 5 秒轮询
const POLL_INTERVAL_HIDDEN = 30000; // spec §12.2: 页面不可见时 30 秒
const HEARTBEAT_INTERVAL = 60000;  // spec §6.4: 60 秒心跳
const ERROR_RETRY_DELAY = 10000;  // spec §6.4: 网络错误 10 秒后重试

export class SyncClient {
  private mapId: string;
  private nickname: string;
  private sinceTimestamp: string | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  private heartbeatTimer: ReturnType<typeof setInterval> | null = null;
  private errorRetryTimer: ReturnType<typeof setTimeout> | null = null;
  private isPolling = false;
  private currentInterval = POLL_INTERVAL;
  private visibilityHandler: (() => void) | null = null;

  constructor(mapId: string, nickname: string) {
    this.mapId = mapId;
    this.nickname = nickname;
  }

  // spec §6.4: start — 使用 server_time 初始化轮询
  start(initialServerTime: string) {
    // 防御性清理：避免重复调用 start 导致定时器泄漏
    this.stop();
    this.sinceTimestamp = initialServerTime;
    this.currentInterval = POLL_INTERVAL;
    this.poll();
    this.timer = setInterval(() => this.poll(), this.currentInterval);
    this.startHeartbeat();
    this.setupVisibilityHandling();
  }

  // spec §6.4: stop — 清除所有定时器
  stop() {
    if (this.timer) { clearInterval(this.timer); this.timer = null; }
    if (this.heartbeatTimer) { clearInterval(this.heartbeatTimer); this.heartbeatTimer = null; }
    if (this.errorRetryTimer) { clearTimeout(this.errorRetryTimer); this.errorRetryTimer = null; }
    if (this.visibilityHandler) {
      document.removeEventListener('visibilitychange', this.visibilityHandler);
      this.visibilityHandler = null;
    }
  }

  // spec §12.2: 页面可见性 → 调整轮询频率
  private setupVisibilityHandling() {
    this.visibilityHandler = () => {
      if (document.hidden) {
        // 页面不可见 → 降低频率至 30 秒
        this.setInterval(POLL_INTERVAL_HIDDEN);
      } else {
        // 页面恢复可见 → 立即轮询 + 恢复 5 秒频率
        this.setInterval(POLL_INTERVAL);
        this.poll();
      }
    };
    document.addEventListener('visibilitychange', this.visibilityHandler);
  }

  // 动态调整轮询间隔
  setInterval(ms: number) {
    this.currentInterval = ms;
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = setInterval(() => this.poll(), ms);
    }
  }

  // spec §6.4: poll — 轮询 GET /changes
  private async poll() {
    if (!this.sinceTimestamp || this.isPolling) return;
    // spec §6.4: navigator.onLine 为 false 时停止轮询
    if (!navigator.onLine) {
      useCollabStore.getState().setSyncStatus('offline');
      return;
    }

    this.isPolling = true;
    useCollabStore.getState().setSyncStatus('syncing');

    try {
      const res = await SyncApi.getChanges(this.mapId, this.sinceTimestamp);
      if (res.code !== 0) throw new Error(res.message);

      const { changes, server_time, online_users, has_more } = res.data;

      // spec §6.3: 逐条应用变更
      for (const change of changes) {
        this.applyChange(change);
      }

      // 更新在线用户列表
      useCollabStore.getState().setOnlineUsers(online_users);

      // spec §6.6: has_more 机制 — 单次返回满 limit 条时立即再拉取
      if (has_more && changes.length > 0) {
        // 使用最后一条变更的时间戳作为游标，而非 server_time
        // （server_time 会跳过当前批次与下一批之间尚未拉取的变更）
        const lastChangeTimestamp = changes[changes.length - 1].timestamp;
        this.sinceTimestamp = lastChangeTimestamp;
        useCollabStore.getState().setLastSyncTime(lastChangeTimestamp);
        // 延迟到下一个 tick 执行，确保 finally 块先重置 isPolling
        setTimeout(() => this.poll(), 0);
        return;
      }

      // 更新轮询时间戳
      this.sinceTimestamp = server_time;
      useCollabStore.getState().setLastSyncTime(server_time);
      useCollabStore.getState().setSyncStatus('synced');
    } catch {
      // spec §6.4: 网络错误时 10 秒后自动重试
      useCollabStore.getState().setSyncStatus('error');
      this.errorRetryTimer = setTimeout(() => {
        this.errorRetryTimer = null;
        this.poll();
      }, ERROR_RETRY_DELAY);
    } finally {
      this.isPolling = false;
    }
  }

  // spec §6.3: applyChange — 根据 entity:action 组合更新对应 Store
  private applyChange(change: ChangeRecord) {
    const { entity, action, entity_id, data } = change;
    const key = `${entity}:${action}`;

    switch (key) {
      // === Marker ===
      case 'marker:create': {
        // 防止重复添加（乐观更新可能已替换 temp ID 为真实 ID）
        const exists = useMarkerStore.getState().markers.some((m) => m.id === data.id);
        if (!exists) {
          useMarkerStore.getState().addMarker(data as unknown as Marker);
        }
        break;
      }
      case 'marker:update':
      case 'marker:move': {
        // spec §9.6: 防止编辑冲突 — 如果正在编辑此标记，提示用户
        const selected = useMarkerStore.getState().selectedMarker;
        if (selected && selected.id === entity_id) {
          useCollabStore.getState().setConflictMarkerId(entity_id);
        }
        useMarkerStore.getState().updateMarker(entity_id, data as Partial<Marker>);
        break;
      }
      case 'marker:delete': {
        useMarkerStore.getState().removeMarker(entity_id);
        break;
      }

      // === Category ===
      case 'category:create': {
        const exists = useMarkerStore.getState().categories.some((c) => c.id === data.id);
        if (!exists) {
          useMarkerStore.getState().addCategory(data as unknown as Category);
        }
        break;
      }
      case 'category:update': {
        useMarkerStore.getState().updateCategory(entity_id, data as Partial<Category>);
        break;
      }
      case 'category:delete': {
        // spec §6.3: 删除分类时，将该分类下的标记设为未分类
        useMarkerStore.getState().removeCategory(entity_id);
        useMarkerStore.getState().markers.forEach((m) => {
          if (m.category === entity_id) {
            useMarkerStore.getState().updateMarker(m.id, { category: 'uncategorized' });
          }
        });
        break;
      }

      // === City ===
      case 'city:create': {
        const cityData = data as unknown as City;
        const exists = useCityStore.getState().cities.some((c) => c.name === cityData.name);
        if (!exists) {
          useCityStore.getState().addCity(cityData);
        }
        break;
      }
      case 'city:delete': {
        // spec §6.3: 级联删除 — 移除城市及关联的标记、分类、路线
        const cascadeData = data as unknown as {
          city_name: string;
          cascade: { marker_ids: string[]; category_ids: string[]; route_ids: string[] };
        };
        useCityStore.getState().removeCity(cascadeData.city_name);
        cascadeData.cascade.marker_ids.forEach((id) => useMarkerStore.getState().removeMarker(id));
        cascadeData.cascade.category_ids.forEach((id) => useMarkerStore.getState().removeCategory(id));
        cascadeData.cascade.route_ids.forEach((id) => useRouteStore.getState().removeRoute(id));
        break;
      }
      case 'city:update': {
        useCityStore.getState().updateCity(entity_id, data as Partial<City>);
        break;
      }

      // === Route ===
      case 'route:create': {
        const exists = useRouteStore.getState().routes.some((r) => r.id === data.id);
        if (!exists) {
          useRouteStore.getState().addRoute(data as unknown as Route);
        }
        break;
      }
      case 'route:update': {
        useRouteStore.getState().updateRoute(entity_id, data as Partial<Route>);
        break;
      }
      case 'route:delete': {
        useRouteStore.getState().removeRoute(entity_id);
        break;
      }

      // === Map ===
      case 'map:update': {
        useMapStore.getState().applyUpdate(data);
        break;
      }
    }
  }

  // spec §6.4: startHeartbeat — 每 60 秒发送心跳
  private startHeartbeat() {
    this.sendHeartbeat();
    this.heartbeatTimer = setInterval(() => this.sendHeartbeat(), HEARTBEAT_INTERVAL);
  }

  private async sendHeartbeat() {
    const city = useCityStore.getState().currentCity?.name || '';
    try {
      await SyncApi.heartbeat(this.mapId, this.nickname, city);
    } catch {
      // 心跳失败静默忽略，下次轮询会重试
    }
  }
}
