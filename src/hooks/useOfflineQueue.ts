// 秋米地图 v5.1 — 离线队列 Hook
// 规范 §9.9 — F9 离线编辑：离线入队 + 上线重放 + 全量同步
// 规范 §3.2 — 离线恢复流程：读取队列→排序→逐条重放→删除→全量同步→恢复轮询

import { useEffect, useRef, useCallback } from 'react';
import { enqueue, getAllOffline, removeFromQueue, clearQueue, getQueueLength } from '../lib/offline';
import type { OfflineOperation, OfflineOperationType, OfflineEntity } from '../types/offline';
import { useCollabStore } from '../stores/useCollabStore';
import { MarkerApi, CategoryApi, CityApi, RouteApi } from '../lib/api';
import { genTempId } from '../lib/id';

export function useOfflineQueue(
  mapId: string,
  onReplayComplete: () => void,
) {
  const isReplayingRef = useRef(false);

  // spec §9.9: enqueue — 将操作加入离线队列
  const enqueueOperation = useCallback(async (
    type: OfflineOperationType,
    entity: OfflineEntity,
    data: { entityId?: string; body?: unknown },
  ): Promise<void> => {
    const operation: OfflineOperation = {
      id: genTempId(),
      type,
      entity,
      data: {
        mapId,
        ...data,
      },
      timestamp: Date.now(),
    };
    await enqueue(operation);
    useCollabStore.getState().incrementPending();
  }, [mapId]);

  // spec §9.9: replay — 逐条重放离线队列
  const replayQueue = useCallback(async (): Promise<void> => {
    if (isReplayingRef.current) return;
    isReplayingRef.current = true;

    try {
      const operations = await getAllOffline();
      if (operations.length === 0) return;

      useCollabStore.getState().setSyncStatus('syncing');

      // 按时间戳排序（spec §9.9: 按时间戳排序，逐条重放）
      operations.sort((a, b) => a.timestamp - b.timestamp);

      let successCount = 0;

      for (const op of operations) {
        try {
          await replayOperation(op);
          await removeFromQueue(op.id);
          useCollabStore.getState().decrementPending();
          successCount++;
        } catch {
          // 单条失败时停止重放，保留剩余操作（spec §9.9: 成功一条就从队列删除）
          break;
        }
      }

      // 更新同步状态
      const remaining = await getQueueLength();
      useCollabStore.getState().setSyncStatus(remaining > 0 ? 'error' : 'synced');

      // spec §9.9: 全部同步完成后，执行一次全量同步确保一致性
      if (successCount > 0) {
        onReplayComplete();
      }
    } finally {
      isReplayingRef.current = false;
    }
  }, [onReplayComplete]);

  // 监听 online 事件 — 恢复网络后自动重放
  useEffect(() => {
    const handleOnline = () => {
      // 延迟 1 秒执行，确保 SyncClient 已重新启动
      setTimeout(() => {
        replayQueue();
      }, 1000);
    };

    window.addEventListener('online', handleOnline);
    return () => window.removeEventListener('online', handleOnline);
  }, [replayQueue]);

  // 页面加载时如果有待同步操作且在线，也尝试重放
  useEffect(() => {
    if (navigator.onLine) {
      getQueueLength().then((len) => {
        if (len > 0) {
          replayQueue();
        }
      });
    }
  }, [replayQueue]);

  // 清空队列（用于测试或手动清除）
  const clearAll = useCallback(async (): Promise<void> => {
    await clearQueue();
  }, []);

  return {
    enqueueOperation,
    replayQueue,
    clearAll,
  };
}

// 重放单条操作 — 映射到对应 API 调用
async function replayOperation(op: OfflineOperation): Promise<void> {
  const { type, entity, data } = op;
  const { mapId, entityId, body } = data;
  const key = `${entity}:${type}`;

  switch (key) {
    // === Marker ===
    case 'marker:create':
      await MarkerApi.create(mapId, body as Record<string, unknown>);
      break;
    case 'marker:update':
      await MarkerApi.update(mapId, entityId!, body as Record<string, unknown>);
      break;
    case 'marker:delete':
      await MarkerApi.remove(mapId, entityId!);
      break;
    case 'marker:move': {
      const moveBody = body as { lat: number; lng: number; updated_by?: string };
      await MarkerApi.move(mapId, entityId!, moveBody.lat, moveBody.lng, moveBody.updated_by);
      break;
    }

    // === Category ===
    case 'category:create':
      await CategoryApi.create(mapId, body as never);
      break;
    case 'category:update':
      await CategoryApi.update(mapId, entityId!, body as Record<string, unknown>);
      break;
    case 'category:delete':
      await CategoryApi.remove(mapId, entityId!);
      break;

    // === City ===
    case 'city:create':
      await CityApi.add(mapId, body as never);
      break;
    case 'city:update':
      await CityApi.update(mapId, entityId!, body as Record<string, unknown>);
      break;
    case 'city:delete':
      await CityApi.remove(mapId, entityId!);
      break;

    // === Route ===
    case 'route:create':
      await RouteApi.create(mapId, body as Record<string, unknown>);
      break;
    case 'route:update':
      await RouteApi.update(mapId, entityId!, body as Record<string, unknown>);
      break;
    case 'route:delete':
      await RouteApi.remove(mapId, entityId!);
      break;

    default:
      // 未知操作类型，跳过
      break;
  }
}
